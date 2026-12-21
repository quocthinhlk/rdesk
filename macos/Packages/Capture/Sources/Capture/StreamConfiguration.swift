import Foundation

// MARK: - Capture Presets and ResizeHint

/// Capture presets from docs/poc/P02-media.md.
public enum CapturePreset: String, CaseIterable, Sendable {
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

  public var minimumFrameInterval: CMTime {
    // Compute from fps: interval = 1/fps seconds
    let nanos = 1_000_000_000_000 / Int64(fps) * 1_000_000_000 // simplified
    return CMTimeMake(value: 0, timescale: 1_000_000_000) // placeholder
  }
}

/// ResizeHint from PROTOCOL.md: keepRatio (preserve aspect ratio, even numbers) or fitPreset.
public enum ResizeHint: String, CaseIterable, Sendable {
  case keepRatio
  case fitPreset

  /// Compute output size for a base size, preserving aspect ratio and even numbers.
  public func size(for baseWidth: Int, baseHeight: Int) -> (width: Int, height: Int) {
    switch self {
    case .keepRatio:
      // Preserve ratio, round to even numbers
      let gcd = Swift.gcd(baseWidth, baseHeight)
      let w = max(2, baseWidth &* 1)
      let h = max(2, baseHeight &* 1)
      // Keep ratio, make both even
      if w % 2 != 0 { w += 1 }
      if h % 2 != 0 { h += 1 }
      return (w, h)
    case .fitPreset:
      // Clamp to preset max length (e.g., balanced: 1920)
      // Simplified: use base size scaled down if too large
      let w = min(baseWidth, 1920)
      let h = min(baseHeight, 1920 * 9 / 16)
      return (max(2, w), max(2, h))
    }
  }
}
