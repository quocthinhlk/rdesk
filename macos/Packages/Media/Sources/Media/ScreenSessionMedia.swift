import AgentCore
import Capture
import Foundation
import RDProto

/// A session's media on a real Mac: the main display captured into a WebRTC peer connection.
final class ScreenSessionMedia: SessionMedia, @unchecked Sendable {
  private let peer: WebRTCPeer
  private let capturer: ScreenCapturer

  init(peer: WebRTCPeer, capturer: ScreenCapturer) {
    self.peer = peer
    self.capturer = capturer
  }

  var events: AsyncStream<PeerEvent> { peer.events }

  func createOffer(iceRestart: Bool) async throws -> String { try await peer.createOffer(iceRestart: iceRestart) }
  func setRemoteAnswer(_ sdp: String) async throws { try await peer.setRemoteAnswer(sdp) }
  func addRemoteCandidate(_ candidate: IceCandidateInfo) async throws { try await peer.addRemoteCandidate(candidate) }
  func send(_ data: Data, on channel: DataChannelLabel) async -> Bool { peer.send(data, on: channel) }
  func connectionType() async -> Rdesk_V1_ConnectionType { await peer.connectionType() }

  func apply(_ preset: VideoPreset) async {
    peer.apply(preset)
    _ = try? await capturer.update(maxSide: preset.maxSide, fps: preset.fps)
  }

  func stats() async -> MediaStats {
    var stats = await peer.encoderStats()
    stats.captureFps = capturer.takeFrameRate()
    return stats
  }

  func close() async {
    await capturer.stop()
    peer.close()
  }
}

/// Builds `ScreenSessionMedia`. Capture starts before the offer, so the first frames are ready.
public struct ScreenSessionMediaFactory: SessionMediaFactory {
  private let log: @Sendable (String) -> Void

  /// - Parameter log: diagnostics without content (capture stops, errors).
  public init(log: @escaping @Sendable (String) -> Void = { _ in }) {
    self.log = log
  }

  public func make(iceServers: [IceServerConfig], preset: VideoPreset) async throws -> any SessionMedia {
    let peer = try WebRTCPeer(iceServers: iceServers)
    let log = self.log
    let capturer = ScreenCapturer(
      onFrame: { [peer] buffer, ns in peer.deliver(buffer, timestampNs: ns) },
      onStop: { reason in log("capture stopped: \(reason)") })
    do {
      let size = try await capturer.start(maxSide: preset.maxSide, fps: preset.fps)
      log("capture started: \(size.width)x\(size.height) at \(preset.fps) fps")
    } catch {
      peer.close()
      throw error
    }
    peer.apply(preset)
    return ScreenSessionMedia(peer: peer, capturer: capturer)
  }
}
