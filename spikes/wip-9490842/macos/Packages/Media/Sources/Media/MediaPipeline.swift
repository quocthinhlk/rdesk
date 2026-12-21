import Foundation
import os.log

// MARK: - Media Pipeline

/// Coordinates the full media pipeline: PeerConnection ↔ capture ↔ encoder ↔ DataChannels.
/// All configuration changes go through control channel (no SDP renegotiation).
public final class MediaPipeline: Sendable {
  // MARK: - Preset Definitions

  public enum Preset: String, Sendable, CaseIterable {
    case smooth      // 60 fps / 6 Mbps
    case balanced    // 30 fps / 4 Mbps / max length 1920
    case sharp       // 30 fps / 8 Mbps / max length 2560

    public var fps: Int {
      switch self {
      case .smooth: return 60
      case .balanced: return 30
      case .sharp: return 30
      }
    }

    public var bitrateBps: UInt64 {
      switch self {
      case .smooth: return 6_000_000
      case .balanced: return 4_000_000
      case .sharp: return 8_000_000
      }
    }

    public var maxPixelLength: Int {
      switch self {
      case .smooth: return Int.max / 2
      case .balanced: return 1920
      case .sharp: return 2560
      }
    }

    public var degradationPreference: RTCDegradationPreference {
      return .maintainFrameRate
    }
  }

  // MARK: - Properties

  public private(set) var peerConnection: RTCPeerConnection?
  public private(set) var currentPreset: Preset = .balanced

  private let videoEncoderFactory = VideoEncoderFactory()
  private var dataChannels: [String: RTCDataChannel] = [:]

  private let logger = Logger(subsystem: "io.github.quocthinhlk.rdesk", category: "MediaPipeline")

  // MARK: - Session Lifecycle

  /// Create a peer connection with ICE servers, add video track, and create 6 DataChannels.
  public func startSession(
    iceServers: [RTCIceServer],
    preset: Preset,
    contentFilter: SCContentFilter?
  ) async throws {
    currentPreset = preset

    let factory = RTCPeerConnectionFactory()

    // Compute dimensions from preset
    let width = preset.maxPixelLength
    let height = preset.maxPixelLength
    let fps = preset.fps

    let constraints = RTCMediaConstraints(
      mandatoryConstraints: [
        "minWidth": "\(width)",
        "maxWidth": "\(width)",
        "minHeight": "\(height)",
        "maxHeight": "\(height)",
        "minFps": "\(fps)",
        "maxFps": "\(fps)"
      ],
      optionalConstraints: ["googCpuOveruseDetection": "false"]
    )

    var config = RTCConfiguration()
    config.iceServers = iceServers

    peerConnection = factory.peerConnection(
      with: config,
      constraints: constraints,
      delegate: nil
    )

    guard peerConnection != nil else {
      throw MediaPipelineError.peerConnectionCreationFailed
    }

    // Configure video encoder from preset
    videoEncoderFactory.configure(with: preset, width: width, height: height)

    // Add video track (placeholder; real capture wiring happens in SessionMediaCoordinator)
    let videoTrack = factory.videoTrack(with: .hundred, trackId: "screen_capture")
    peerConnection?.add(videoTrack)

    // Create 6 DataChannels per PROTOCOL.md §2.5
    try createDataChannels()

    // Set degradation preference
    peerConnection?.degradationPreference = preset.degradationPreference

    logger.info("Media pipeline started with preset \(preset.rawValue)")
  }
}