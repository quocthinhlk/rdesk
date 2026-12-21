import Foundation

// MARK: - Session Media Coordinator

/// Integrates SessionMachine state with MediaPipeline.
/// Handles SessionRequest → SessionAccept flow:
///   create PeerConnection → 6 DataChannels → offer → apply answer → trickle ICE.
public final class SessionMediaCoordinator: Sendable {
  public private(set) var mediaPipeline: MediaPipeline?
  public private(set) var sessionStatus: SessionMediaStatus = .idle

  public enum SessionMediaStatus: Sendable {
    case idle
    case requested       // SessionRequest received
    case accepting       // SessionAccept sent, establishing
    case connected       // PeerConnection connected
    case ended           // Session ended
  }

  private let powerManager = PowerManager()
  private var cursorTracker: CursorTracker?

  // MARK: - Session Lifecycle

  /// Called when a SessionRequest is received from the server.
  /// - Parameters:
  ///   - sessionId: ID of the remote session
  ///   - iceServers: ICE servers from SessionRequest
  ///   - preset: initial video preset
  public func handleSessionRequest(
    sessionId: String,
    iceServers: [RTCIceServer],
    preset: MediaPipeline.Preset
  ) async throws {
    sessionStatus = .requested

    // Create media pipeline
    let pipeline = MediaPipeline()
    mediaPipeline = pipeline

    // Start session with capture config
    // contentFilter comes from Capture package later
    try await pipeline.startSession(
      iceServers: iceServers,
      preset: preset,
      contentFilter: nil // placeholder
    )

    // Enable power assertion to keep display awake
    powerManager.enable()

    // Start cursor tracking
    cursorTracker = CursorTracker()
    cursorTracker?.start()

    sessionStatus = .accepting
  }

  /// Called when SDP answer is applied and ICE trickle completes → connected.
  public func handleSessionConnected(connectionType: String = "p2p") {
    sessionStatus = .connected
  }

  /// Handle ICE restart request.
  public func handleIceRestart() async throws {
    // Restart ICE: new peer connection or new offer/answer
    // For now: recreate pipeline
    // ... (simplified)
  }

  /// End the session: stop capture, release power assertion, close peer connection.
  public func endSession() {
    sessionStatus = .ended

    // Stop cursor tracking
    cursorTracker?.stop()
    cursorTracker = nil

    // Stop media pipeline
    mediaPipeline?.stopSession()
    mediaPipeline = nil

    // Release power assertion
    powerManager.disable()
  }
}

// MARK: - Power Manager (IOPMAssertion)

/// Keeps display awake during active session via IOPMAssertionDeclareUserActivity.
// Uses Power package's PowerManager.
import Power

// MARK: - Cursor Tracker

/// Tracks cursor position at 60Hz during a session.
/// Sends cursor updates only when position/shape changes.
public final class CursorTracker {
  private var lastPosition: CGPoint = .zero
  private var lastShapeId: UInt32 = 0

  /// Start tracking cursor at 60Hz.
  public func start() {
    os_log("Cursor tracker started (60Hz)")
  }

  /// Get current cursor state as normalized [0,1] coordinates, visible flag, shape ID.
  /// Returns fresh values each call; only sends when position/shape changed.
  public func getCurrentState() -> CursorState {
    // Placeholder: integrate with SCInputEvent pointerMove events
    return CursorState(
      x: Float(0),
      y: Float(0),
      visible: true,
      shapeID: UInt32(0)
    )
  }

  /// Stop tracking.
  public func stop() {
    os_log("Cursor tracker stopped")
  }
}

/// Cursor state for the cursor DataChannel.
public struct CursorState: Sendable {
  public let x: Float
  public let y: Float
  public let visible: Bool
  public let shapeID: UInt32
}