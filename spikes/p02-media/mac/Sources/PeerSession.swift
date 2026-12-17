import Foundation
@preconcurrency import WebRTC

/// One peer connection to one viewer: a send-only H.264 track and the `control` channel.
@MainActor
final class PeerSession: NSObject {
  struct SenderStats: Sendable {
    var encoder = ""
    var encodeMs = 0.0
    var limitation = ""
  }

  private let pc: RTCPeerConnection
  private let transceiver: RTCRtpTransceiver
  private let control: RTCDataChannel
  private let onCandidate: @MainActor (SignalMessage) -> Void
  private let onControl: @MainActor (Data) -> Void
  private let onState: @MainActor (String) -> Void
  private var lastEncode: (frames: Double, seconds: Double)?

  init(
    factory: RTCPeerConnectionFactory, source: RTCVideoSource, credentials: TurnCredentials,
    onCandidate: @escaping @MainActor (SignalMessage) -> Void,
    onControl: @escaping @MainActor (Data) -> Void,
    onState: @escaping @MainActor (String) -> Void
  ) throws {
    let config = RTCConfiguration()
    config.sdpSemantics = .unifiedPlan
    config.bundlePolicy = .maxBundle
    config.continualGatheringPolicy = .gatherContinually
    let host = credentials.turnDomain
    config.iceServers = [
      RTCIceServer(urlStrings: ["stun:\(host):3478"]),
      RTCIceServer(
        urlStrings: [
          "turn:\(host):3478?transport=udp", "turn:\(host):3478?transport=tcp", "turns:\(host):5349?transport=tcp",
        ], username: credentials.username, credential: credentials.credential),
    ]
    let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
    guard let pc = factory.peerConnection(with: config, constraints: constraints, delegate: nil) else {
      throw ProbeError("cannot create the peer connection")
    }

    let track = factory.videoTrack(with: source, trackId: "screen")
    let initial = RTCRtpTransceiverInit()
    initial.direction = .sendOnly
    initial.streamIds = ["screen"]
    guard let transceiver = pc.addTransceiver(with: track, init: initial),
      let control = pc.dataChannel(forLabel: "control", configuration: RTCDataChannelConfiguration())
    else { throw ProbeError("cannot add the video track or data channel") }

    // Keep H.264 and its retransmission format; nothing else may be negotiated.
    let codecs = factory.rtpSenderCapabilities(forKind: kRTCMediaStreamTrackKindVideo).codecs
      .filter { ["h264", "rtx"].contains($0.name.lowercased()) }
    try transceiver.setCodecPreferences(codecs, error: ())

    self.pc = pc
    self.transceiver = transceiver
    self.control = control
    self.onCandidate = onCandidate
    self.onControl = onControl
    self.onState = onState
    super.init()
    pc.delegate = self
    control.delegate = self
  }

  func apply(_ preset: Preset) {
    let parameters = transceiver.sender.parameters
    parameters.degradationPreference = NSNumber(value: RTCDegradationPreference.maintainResolution.rawValue)
    for encoding in parameters.encodings {
      encoding.maxBitrateBps = NSNumber(value: preset.bitrateKbps * 1000)
      encoding.maxFramerate = NSNumber(value: preset.fps)
    }
    transceiver.sender.parameters = parameters
    // Start near the target instead of ramping up from 300 kbps.
    _ = pc.setBweMinBitrateBps(
      NSNumber(value: 300_000), currentBitrateBps: NSNumber(value: preset.bitrateKbps * 500),
      maxBitrateBps: NSNumber(value: preset.bitrateKbps * 1000))
  }

  func makeOffer() async throws -> SignalMessage {
    let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
    let sdp: String = try await withCheckedThrowingContinuation { continuation in
      pc.offer(for: constraints) { description, error in
        if let description {
          continuation.resume(returning: description.sdp)
        } else {
          continuation.resume(throwing: error ?? ProbeError("offer failed"))
        }
      }
    }
    try await pc.setLocalDescription(RTCSessionDescription(type: .offer, sdp: sdp))
    return SignalMessage(type: "offer", sdp: sdp)
  }

  func handle(_ message: SignalMessage) async throws {
    if message.type == "answer", let sdp = message.sdp {
      try await pc.setRemoteDescription(RTCSessionDescription(type: .answer, sdp: sdp))
    } else if message.type == "candidate", let candidate = message.candidate {
      try await pc.add(
        RTCIceCandidate(sdp: candidate, sdpMLineIndex: message.sdpMLineIndex ?? 0, sdpMid: message.sdpMid))
    }
  }

  func send(_ message: some Encodable) {
    guard control.readyState == .open, let data = try? JSONEncoder().encode(message) else { return }
    control.sendData(RTCDataBuffer(data: data, isBinary: false))
  }

  func senderStats() async -> SenderStats {
    let raw: (encoder: String, limitation: String, frames: Double, seconds: Double)? =
      await withCheckedContinuation { continuation in
        pc.statistics { report in
          let outbound = report.statistics.values.first { $0.type == "outbound-rtp" }?.values
          continuation.resume(
            returning: outbound.map {
              (
                $0["encoderImplementation"] as? String ?? "", $0["qualityLimitationReason"] as? String ?? "",
                ($0["framesEncoded"] as? NSNumber)?.doubleValue ?? 0,
                ($0["totalEncodeTime"] as? NSNumber)?.doubleValue ?? 0
              )
            })
        }
      }
    guard let raw else { return SenderStats() }
    defer { lastEncode = (raw.frames, raw.seconds) }
    var stats = SenderStats(encoder: raw.encoder, limitation: raw.limitation)
    if let last = lastEncode, raw.frames > last.frames {
      stats.encodeMs = (raw.seconds - last.seconds) / (raw.frames - last.frames) * 1000
    }
    return stats
  }

  func close() {
    pc.delegate = nil
    control.delegate = nil
    pc.close()
  }
}

// WebRTC calls its delegates on its own signaling thread.
extension PeerSession: RTCPeerConnectionDelegate, RTCDataChannelDelegate {
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {
    let message = SignalMessage(
      type: "candidate", candidate: candidate.sdp, sdpMid: candidate.sdpMid, sdpMLineIndex: candidate.sdpMLineIndex)
    Task { @MainActor in self.onCandidate(message) }
  }

  nonisolated func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCPeerConnectionState) {
    let names = ["new", "connecting", "connected", "disconnected", "failed", "closed"]
    let name = names.indices.contains(state.rawValue) ? names[state.rawValue] : "unknown"
    Task { @MainActor in self.onState(name) }
  }

  nonisolated func dataChannel(_ channel: RTCDataChannel, didReceiveMessageWith buffer: RTCDataBuffer) {
    let data = buffer.data
    Task { @MainActor in self.onControl(data) }
  }

  nonisolated func dataChannelDidChangeState(_ channel: RTCDataChannel) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCSignalingState) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
  nonisolated func peerConnectionShouldNegotiate(_ pc: RTCPeerConnection) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceConnectionState) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceGatheringState) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
  nonisolated func peerConnection(_ pc: RTCPeerConnection, didOpen channel: RTCDataChannel) {}
}
