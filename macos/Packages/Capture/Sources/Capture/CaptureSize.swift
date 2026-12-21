import Foundation

/// The size of captured frames in pixels.
public struct CaptureSize: Sendable, Equatable {
  public let width: Int
  public let height: Int

  public init(width: Int, height: Int) {
    self.width = width
    self.height = height
  }

  /// Scales a display of `native` pixels so that its longest side is at most `maxSide` (0 keeps
  /// it). Never upscales. Both sides are even, as 4:2:0 video needs.
  public static func fitting(native: CaptureSize, maxSide: Int) -> CaptureSize {
    let longest = max(native.width, native.height)
    let ratio = maxSide > 0 && longest > maxSide ? Double(maxSide) / Double(longest) : 1
    let even = { (value: Int) in max(2, Int(Double(value) * ratio / 2) * 2) }
    return CaptureSize(width: even(native.width), height: even(native.height))
  }
}
