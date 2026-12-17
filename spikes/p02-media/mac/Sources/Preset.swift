import Foundation

struct Preset: Codable, Hashable, Identifiable, Sendable {
  let id: String
  /// Longest side in pixels; 0 keeps the native resolution.
  let maxSide: Int
  let fps: Int
  let bitrateKbps: Int

  static let all = [
    Preset(id: "1920@30", maxSide: 1920, fps: 30, bitrateKbps: 8000),
    Preset(id: "1920@60", maxSide: 1920, fps: 60, bitrateKbps: 12000),
    Preset(id: "native@30", maxSide: 0, fps: 30, bitrateKbps: 15000),
    Preset(id: "native@60", maxSide: 0, fps: 60, bitrateKbps: 20000),
    Preset(id: "1280@30", maxSide: 1280, fps: 30, bitrateKbps: 4000),
    Preset(id: "1280@60", maxSide: 1280, fps: 60, bitrateKbps: 6000),
  ]
}
