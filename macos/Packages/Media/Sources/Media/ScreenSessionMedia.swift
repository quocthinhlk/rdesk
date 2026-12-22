import AgentCore
import Capture
import Foundation
import RDProto

/// A session's media on a real Mac: the main display captured into a WebRTC peer connection.
final class ScreenSessionMedia: SessionMedia, @unchecked Sendable {
  /// How often the pointer's look is checked, and how often the current one is sent again: the
  /// cursor channel drops lost messages (docs/PROTOCOL.md §2.5).
  static let cursorPoll: Duration = .milliseconds(50)
  static let cursorRepeat: Duration = .seconds(1)

  private let peer: WebRTCPeer
  private let capturer: ScreenCapturer
  private let cursorTask: Task<Void, Never>

  init(peer: WebRTCPeer, capturer: ScreenCapturer) {
    self.peer = peer
    self.capturer = capturer
    cursorTask = Task { [peer] in await Self.sendCursor(to: peer) }
  }

  /// Sends the pointer's look when it changes, and again every second.
  static func sendCursor(to peer: WebRTCPeer) async {
    var shapes: [Data: UInt32] = [:]
    var last: CursorSnapshot?
    var lastSent = ContinuousClock.now
    while !Task.isCancelled {
      try? await Task.sleep(for: cursorPoll)
      guard let snapshot = CursorSnapshot.current() else { continue }
      let changed = snapshot.png != last?.png
      guard changed || ContinuousClock.now - lastSent >= cursorRepeat else { continue }
      let id: UInt32
      if let known = shapes[snapshot.png] {
        id = known
      } else {
        id = UInt32(shapes.count + 1)
        shapes[snapshot.png] = id
      }
      let state = Rdesk_V1_CursorState.with {
        $0.x = snapshot.x
        $0.y = snapshot.y
        $0.visible = true
        $0.shapeID = id
        $0.imagePng = snapshot.png
        $0.hotspotX = UInt32(snapshot.hotspotX)
        $0.hotspotY = UInt32(snapshot.hotspotY)
        $0.width = UInt32(snapshot.width)
        $0.height = UInt32(snapshot.height)
      }
      guard let bytes: Data = try? state.serializedBytes(), peer.send(bytes, on: .cursor) else { continue }
      last = snapshot
      lastSent = .now
    }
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
    cursorTask.cancel()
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
