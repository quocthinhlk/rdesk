import AgentCore
import CoreVideo
import Foundation
import RDProto
@preconcurrency import WebRTC

public enum MediaError: Error, Equatable {
  case peerConnection
  case videoTrack
  case dataChannel(String)
  case offer
}

/// The agent's WebRTC peer connection: one send-only H.264 video track and the six DataChannels
/// (docs/PROTOCOL.md §2.5). Delegate callbacks arrive on WebRTC's signaling thread and leave, in
/// order, through `events`.
public final class WebRTCPeer: NSObject, @unchecked Sendable {
  public let events: AsyncStream<PeerEvent>
  private let continuation: AsyncStream<PeerEvent>.Continuation
  private let pc: RTCPeerConnection
  private let source: RTCVideoSource
  private let capturer = RTCVideoCapturer()
  private let transceiver: RTCRtpTransceiver
  private let channels: [DataChannelLabel: RTCDataChannel]
  private let lock = NSLock()
  private var lastEncode: (frames: Double, seconds: Double)?
  private var closed = false

  public init(iceServers: [IceServerConfig]) throws {
    let factory = WebRTCEnvironment.factory
    let config = RTCConfiguration()
    config.sdpSemantics = .unifiedPlan
    config.bundlePolicy = .maxBundle
    config.rtcpMuxPolicy = .require
    config.continualGatheringPolicy = .gatherContinually
    config.iceServers = iceServers.map { server in
      server.username.isEmpty
        ? RTCIceServer(urlStrings: server.urls)
        : RTCIceServer(urlStrings: server.urls, username: server.username, credential: server.credential)
    }
    let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
    guard let pc = factory.peerConnection(with: config, constraints: constraints, delegate: nil) else {
      throw MediaError.peerConnection
    }
    let source = factory.videoSource(forScreenCast: true)
    let track = factory.videoTrack(with: source, trackId: "screen")
    let initial = RTCRtpTransceiverInit()
    initial.direction = .sendOnly
    initial.streamIds = ["screen"]
    guard let transceiver = pc.addTransceiver(with: track, init: initial) else {
      pc.close()
      throw MediaError.videoTrack
    }
    // H.264 and its retransmission format only.
    let codecs = factory.rtpSenderCapabilities(forKind: kRTCMediaStreamTrackKindVideo).codecs
      .filter { ["h264", "rtx"].contains($0.name.lowercased()) }
    try? transceiver.setCodecPreferences(codecs, error: ())

    var channels: [DataChannelLabel: RTCDataChannel] = [:]
    for label in DataChannelLabel.allCases {
      let c = RTCDataChannelConfiguration()
      c.isOrdered = label.ordered
      if let max = label.maxRetransmits { c.maxRetransmits = Int32(max) }
      guard let channel = pc.dataChannel(forLabel: label.rawValue, configuration: c) else {
        pc.close()
        throw MediaError.dataChannel(label.rawValue)
      }
      channels[label] = channel
    }

    (events, continuation) = AsyncStream.makeStream(bufferingPolicy: .unbounded)
    self.pc = pc
    self.source = source
    self.transceiver = transceiver
    self.channels = channels
    super.init()
    pc.delegate = self
    for channel in channels.values { channel.delegate = self }
  }

  /// Feeds one captured frame to the video track. Any thread.
  public func deliver(_ pixelBuffer: CVPixelBuffer, timestampNs: Int64) {
    let buffer = RTCCVPixelBuffer(pixelBuffer: pixelBuffer)
    source.capturer(capturer, didCapture: RTCVideoFrame(buffer: buffer, rotation: ._0, timeStampNs: timestampNs))
  }

  public func createOffer(iceRestart: Bool) async throws -> String {
    let constraints = RTCMediaConstraints(
      mandatoryConstraints: iceRestart ? [kRTCMediaConstraintsIceRestart: kRTCMediaConstraintsValueTrue] : nil,
      optionalConstraints: nil)
    let sdp: String = try await withCheckedThrowingContinuation { continuation in
      pc.offer(for: constraints) { description, error in
        if let description {
          continuation.resume(returning: description.sdp)
        } else {
          continuation.resume(throwing: error ?? MediaError.offer)
        }
      }
    }
    try await pc.setLocalDescription(RTCSessionDescription(type: .offer, sdp: sdp))
    return sdp
  }

  public func setRemoteAnswer(_ sdp: String) async throws {
    try await pc.setRemoteDescription(RTCSessionDescription(type: .answer, sdp: sdp))
  }

  public func addRemoteCandidate(_ candidate: IceCandidateInfo) async throws {
    try await pc.add(
      RTCIceCandidate(
        sdp: candidate.candidate, sdpMLineIndex: candidate.sdpMLineIndex,
        sdpMid: candidate.sdpMid.isEmpty ? nil : candidate.sdpMid))
  }

  @discardableResult
  public func send(_ data: Data, on label: DataChannelLabel) -> Bool {
    guard let channel = channels[label], channel.readyState == .open else { return false }
    return channel.sendData(RTCDataBuffer(data: data, isBinary: true))
  }

  /// Bitrate and frame rate caps; resolution is kept when the network is short (ADR-0012).
  public func apply(_ preset: VideoPreset) {
    let parameters = transceiver.sender.parameters
    parameters.degradationPreference = NSNumber(value: RTCDegradationPreference.maintainResolution.rawValue)
    for encoding in parameters.encodings {
      encoding.maxBitrateBps = NSNumber(value: preset.maxBitrateKbps * 1000)
      encoding.maxFramerate = NSNumber(value: preset.fps)
    }
    transceiver.sender.parameters = parameters
    // Start near the target instead of ramping up from 300 kbps.
    _ = pc.setBweMinBitrateBps(
      NSNumber(value: 300_000), currentBitrateBps: NSNumber(value: preset.maxBitrateKbps * 500),
      maxBitrateBps: NSNumber(value: preset.maxBitrateKbps * 1000))
  }

  public func connectionType() async -> Rdesk_V1_ConnectionType {
    let report = await statistics()
    let stats = report.statistics
    let pairID =
      stats.values.first { $0.type == "transport" }?.values["selectedCandidatePairId"] as? String
      ?? stats.values.first {
        $0.type == "candidate-pair" && ($0.values["nominated"] as? NSNumber)?.boolValue == true
          && ($0.values["state"] as? String) == "succeeded"
      }?.id
    guard let pairID, let pair = stats[pairID],
      let localID = pair.values["localCandidateId"] as? String, let local = stats[localID]
    else { return .p2P }
    let remote = (pair.values["remoteCandidateId"] as? String).flatMap { stats[$0] }
    let relayed =
      local.values["candidateType"] as? String == "relay" || remote?.values["candidateType"] as? String == "relay"
    guard relayed else { return .p2P }
    switch (local.values["relayProtocol"] as? String)?.lowercased() {
    case "tcp": return .relayTcp
    case "tls": return .relayTls
    default: return .relayUdp
    }
  }

  /// Encoder numbers since the previous call; capture fps is the capturer's business.
  public func encoderStats() async -> MediaStats {
    let report = await statistics()
    guard let outbound = report.statistics.values.first(where: { $0.type == "outbound-rtp" })?.values else {
      return MediaStats()
    }
    let number = { (key: String) in (outbound[key] as? NSNumber)?.doubleValue ?? 0 }
    let frames = number("framesEncoded")
    let seconds = number("totalEncodeTime")
    var stats = MediaStats(
      targetBitrateKbps: UInt32(clamping: Int(number("targetBitrate") / 1000)),
      width: UInt32(clamping: Int(number("frameWidth"))), height: UInt32(clamping: Int(number("frameHeight"))))
    lock.withLock {
      if let last = lastEncode, frames > last.frames {
        stats.encodeMsAvg = Float((seconds - last.seconds) / (frames - last.frames) * 1000)
      }
      lastEncode = (frames, seconds)
    }
    return stats
  }

  public func close() {
    let first: Bool = lock.withLock {
      defer { closed = true }
      return !closed
    }
    guard first else { return }
    pc.delegate = nil
    for channel in channels.values {
      channel.delegate = nil
      channel.close()
    }
    pc.close()
    continuation.yield(.state(.closed))
    continuation.finish()
  }

  private func statistics() async -> RTCStatisticsReport {
    await withCheckedContinuation { continuation in
      pc.statistics { continuation.resume(returning: $0) }
    }
  }
}

extension WebRTCPeer: RTCPeerConnectionDelegate, RTCDataChannelDelegate {
  public func peerConnection(_ pc: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {
    continuation.yield(
      .localCandidate(
        IceCandidateInfo(
          candidate: candidate.sdp, sdpMid: candidate.sdpMid ?? "", sdpMLineIndex: candidate.sdpMLineIndex)))
  }

  public func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCPeerConnectionState) {
    let mapped: PeerState
    switch state {
    case .new: mapped = .new
    case .connecting: mapped = .connecting
    case .connected: mapped = .connected
    case .disconnected: mapped = .disconnected
    case .failed: mapped = .failed
    case .closed: mapped = .closed
    @unknown default: return
    }
    continuation.yield(.state(mapped))
  }

  public func dataChannelDidChangeState(_ channel: RTCDataChannel) {
    guard channel.readyState == .open, let label = DataChannelLabel(rawValue: channel.label) else { return }
    continuation.yield(.channelOpen(label))
  }

  public func dataChannel(_ channel: RTCDataChannel, didReceiveMessageWith buffer: RTCDataBuffer) {
    guard let label = DataChannelLabel(rawValue: channel.label), buffer.data.count <= 64 * 1024 else { return }
    continuation.yield(.channelMessage(label, buffer.data))
  }

  public func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCSignalingState) {}
  public func peerConnection(_ pc: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
  public func peerConnection(_ pc: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
  public func peerConnectionShouldNegotiate(_ pc: RTCPeerConnection) {}
  public func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceConnectionState) {}
  public func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceGatheringState) {}
  public func peerConnection(_ pc: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
  public func peerConnection(_ pc: RTCPeerConnection, didOpen channel: RTCDataChannel) {}
}
