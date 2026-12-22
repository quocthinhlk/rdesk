import AgentCore
import Capture
import CoreVideo
import Foundation
import RDProto
import Testing
@preconcurrency import WebRTC

@testable import Media

/// The viewer's side, in-process: answers, collects channels and reads decoding statistics.
final class TestViewer: NSObject, RTCPeerConnectionDelegate, RTCDataChannelDelegate, @unchecked Sendable {
  let pc: RTCPeerConnection
  private let lock = NSLock()
  private var channels: [String: RTCDataChannel] = [:]
  private var received: [String: [Data]] = [:]
  var onCandidate: (@Sendable (RTCIceCandidate) -> Void)?

  init(factory: RTCPeerConnectionFactory = WebRTCEnvironment.factory) throws {
    let config = RTCConfiguration()
    config.sdpSemantics = .unifiedPlan
    guard
      let pc = factory.peerConnection(
        with: config, constraints: RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil),
        delegate: nil)
    else { throw MediaError.peerConnection }
    self.pc = pc
    super.init()
    pc.delegate = self
  }

  /// Frames the viewer received and decoded (inbound-rtp statistics).
  func framesDecoded() async -> Int {
    let report: RTCStatisticsReport = await withCheckedContinuation { c in pc.statistics { c.resume(returning: $0) } }
    let inbound = report.statistics.values.first { $0.type == "inbound-rtp" }
    return (inbound?.values["framesDecoded"] as? NSNumber)?.intValue ?? 0
  }
  var labels: Set<String> { lock.withLock { Set(channels.keys) } }
  func messages(on label: String) -> [Data] { lock.withLock { received[label] ?? [] } }
  func channel(_ label: String) -> RTCDataChannel? { lock.withLock { channels[label] } }

  func answer(_ offer: String) async throws -> String {
    try await pc.setRemoteDescription(RTCSessionDescription(type: .offer, sdp: offer))
    let sdp: String = try await withCheckedThrowingContinuation { c in
      pc.answer(for: RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)) { d, e in
        if let d { c.resume(returning: d.sdp) } else { c.resume(throwing: e ?? MediaError.offer) }
      }
    }
    try await pc.setLocalDescription(RTCSessionDescription(type: .answer, sdp: sdp))
    return sdp
  }

  func peerConnection(_ pc: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) { onCandidate?(candidate) }
  func peerConnection(_ pc: RTCPeerConnection, didOpen channel: RTCDataChannel) {
    channel.delegate = self
    lock.withLock { channels[channel.label] = channel }
  }
  func dataChannel(_ channel: RTCDataChannel, didReceiveMessageWith buffer: RTCDataBuffer) {
    lock.withLock { received[channel.label, default: []].append(buffer.data) }
  }

  func dataChannelDidChangeState(_ channel: RTCDataChannel) {}
  func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCSignalingState) {}
  func peerConnection(_ pc: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
  func peerConnection(_ pc: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
  func peerConnectionShouldNegotiate(_ pc: RTCPeerConnection) {}
  func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceConnectionState) {}
  func peerConnection(_ pc: RTCPeerConnection, didChange state: RTCIceGatheringState) {}
  func peerConnection(_ pc: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
}

/// Polls until `condition` holds, for at most `seconds`.
func eventually(seconds: Double = 10, _ condition: @Sendable () async -> Bool) async -> Bool {
  let deadline = Date().addingTimeInterval(seconds)
  while Date() < deadline {
    if await condition() { return true }
    try? await Task.sleep(for: .milliseconds(20))
  }
  return await condition()
}

final class Collected: @unchecked Sendable {
  private let lock = NSLock()
  private var items: [PeerEvent] = []
  func append(_ e: PeerEvent) { lock.withLock { items.append(e) } }
  var all: [PeerEvent] { lock.withLock { items } }
}

@Suite(.timeLimit(.minutes(1))) struct LoopbackTests {
  @Test func connectsSendsVideoAndCarriesTheChannels() async throws {
    let agent = try WebRTCPeer(iceServers: [])
    let viewer = try TestViewer()
    let events = Collected()
    let pump = Task {
      for await event in agent.events {
        events.append(event)
        if case .localCandidate(let c) = event {
          try? await viewer.pc.add(RTCIceCandidate(sdp: c.candidate, sdpMLineIndex: c.sdpMLineIndex, sdpMid: c.sdpMid))
        }
      }
    }
    viewer.onCandidate = { c in
      Task {
        try? await agent.addRemoteCandidate(
          IceCandidateInfo(candidate: c.sdp, sdpMid: c.sdpMid ?? "", sdpMLineIndex: c.sdpMLineIndex))
      }
    }

    let offer = try await agent.createOffer(iceRestart: false)
    #expect(offer.contains("H264"))
    #expect(!offer.contains("VP8"))
    let answer = try await viewer.answer(offer)
    try await agent.setRemoteAnswer(answer)
    agent.apply(.balanced)

    // Synthetic frames until the viewer decodes some.
    var buffer: CVPixelBuffer?
    CVPixelBufferCreate(nil, 640, 480, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, nil, &buffer)
    let pixels = try #require(buffer)
    let feeder = Task {
      var ns: Int64 = 0
      while !Task.isCancelled {
        ns += 33_000_000
        agent.deliver(pixels, timestampNs: ns)
        try? await Task.sleep(for: .milliseconds(33))
      }
    }
    defer {
      feeder.cancel()
      pump.cancel()
    }

    #expect(await eventually { events.all.contains(.state(.connected)) })
    #expect(await eventually { DataChannelLabel.allCases.allSatisfy { events.all.contains(.channelOpen($0)) } })
    #expect(viewer.labels == Set(DataChannelLabel.allCases.map(\.rawValue)))
    #expect(viewer.channel("input-motion")?.isOrdered == false)
    #expect(viewer.channel("input-motion")?.maxRetransmits == 0)
    #expect(viewer.channel("control")?.isOrdered == true)

    #expect(agent.send(Data([1, 2, 3]), on: .control))
    #expect(await eventually { viewer.messages(on: "control") == [Data([1, 2, 3])] })
    let input = try #require(viewer.channel("input"))
    input.sendData(RTCDataBuffer(data: Data([9]), isBinary: true))
    #expect(await eventually { events.all.contains(.channelMessage(.input, Data([9]))) })

    #expect(await eventually { await viewer.framesDecoded() > 3 })

    // The pointer's look goes out on the cursor channel (needs a window server).
    if CursorSnapshot.current() != nil {
      let cursor = Task { await ScreenSessionMedia.sendCursor(to: agent) }
      #expect(await eventually { !viewer.messages(on: "cursor").isEmpty })
      cursor.cancel()
      let state = try Rdesk_V1_CursorState(serializedBytes: try #require(viewer.messages(on: "cursor").first))
      #expect(state.shapeID == 1 && !state.imagePng.isEmpty && state.width > 0)
    }
    #expect(await agent.connectionType() == .p2P)
    let stats = await agent.encoderStats()
    #expect(stats.width == 640)

    // ICE restart produces a new offer the viewer can answer.
    let restart = try await agent.createOffer(iceRestart: true)
    try await agent.setRemoteAnswer(try await viewer.answer(restart))

    agent.close()
    #expect(await eventually { events.all.last == .state(.closed) })
    viewer.pc.close()
  }
}
