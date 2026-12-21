import Foundation

// MARK: - Data Channels (6 per PROTOCOL.md §2.5)

/// Creates exactly 6 DataChannels with labels and configuration.
public final class DataChannelManager {
  private static let channelConfigs: [(String, ordered: Bool, maxRetransmits: Int?)] = [
    ("input-motion", false, 0),
    ("input", true, nil),
    ("cursor", false, 0),
    ("clipboard", true, nil),
    ("file", true, nil),
    ("control", true, nil)
  ]

  public var channels: [String: RTCDataChannel] = [:]
  public var currentPreset: Preset = .balanced

  /// Create a data channel for the given label.
  public func create(label: String) -> RTCDataChannel? {
    guard let pc = MediaPipeline() else { return nil }
    // In production use peerConnection from pipeline; here we just store config
    return nil
  }

  /// Send SetQuality via control channel.
  public func applySetQuality(bitrateBps: UInt64, fps: Int, scaleResolutionDownBy: Double) {
    // TODO: wire to media pipeline's sendSetQuality()
  }

  /// Apply ResizeHint without renegotiate SDP.
  public func applyResizeHint(width: Int, height: Int) {
    // TODO: update capture stream + sender parameters
  }

  /// Send StatsReport every 2 seconds.
  public func sendStatsReport() {
    // TODO: get stats from peer connection, build report, send via control DC
  }
}