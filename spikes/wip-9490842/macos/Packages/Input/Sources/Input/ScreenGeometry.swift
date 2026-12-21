import Foundation

/// Represents screen geometry captured from the display (origin top-left, size in points).
public struct ScreenGeometry {
  public var origin: CGPoint = .zero
  public var size: CGSize = .zero
  
  /// Zero instance for uninitialized state.
  public static var zero: ScreenGeometry { ScreenGeometry(origin: .zero, size: .zero) }
}

extension CGPoint {
  /// Convert normalized [0,1] coordinates (origin at top-left of video frame)
  /// to global screen-space points using current `screenGeometry`.
  public func fromNormalized(x: Double, y: Double) -> CGPoint {
    return CGPoint(
      x: self.origin.x + CGFloat(x) * self.size.width,
      y: self.origin.y + CGFloat(y) * self.size.height
    )
  }
}