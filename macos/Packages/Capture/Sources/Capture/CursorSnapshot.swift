import AppKit
import CoreGraphics

/// The Mac's pointer: its look and where it is on the main display. The viewer draws it itself, so
/// moving the mouse in the browser shows at once instead of a network round trip later.
public struct CursorSnapshot: Sendable, Equatable {
  /// The pointer image at 1x (one pixel per point), PNG.
  public let png: Data
  public let width: Int
  public let height: Int
  public let hotspotX: Int
  public let hotspotY: Int
  /// Position in [0, 1] on the main display, origin top left.
  public let x: Float
  public let y: Float

  public init(png: Data, width: Int, height: Int, hotspotX: Int, hotspotY: Int, x: Float, y: Float) {
    self.png = png
    self.width = width
    self.height = height
    self.hotspotX = hotspotX
    self.hotspotY = hotspotY
    self.x = x
    self.y = y
  }

  /// Reads the system pointer; works in a process without NSApplication.
  public static func current() -> CursorSnapshot? {
    guard let cursor = NSCursor.currentSystem, let png = png(of: cursor.image) else { return nil }
    let size = cursor.image.size
    let bounds = CGDisplayBounds(CGMainDisplayID())
    let location = CGEvent(source: nil)?.location ?? .zero
    let x = bounds.width > 0 ? (location.x - bounds.minX) / bounds.width : 0
    let y = bounds.height > 0 ? (location.y - bounds.minY) / bounds.height : 0
    return CursorSnapshot(
      png: png, width: Int(size.width.rounded()), height: Int(size.height.rounded()),
      hotspotX: Int(cursor.hotSpot.x.rounded(.down)), hotspotY: Int(cursor.hotSpot.y.rounded(.down)),
      x: Float(min(max(x, 0), 1)), y: Float(min(max(y, 0), 1)))
  }

  /// Draws `image` at one pixel per point.
  static func png(of image: NSImage) -> Data? {
    let width = Int(image.size.width.rounded())
    let height = Int(image.size.height.rounded())
    guard width > 0, height > 0,
      let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: width, pixelsHigh: height, bitsPerSample: 8, samplesPerPixel: 4,
        hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
      let context = NSGraphicsContext(bitmapImageRep: rep)
    else { return nil }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = context
    image.draw(in: NSRect(x: 0, y: 0, width: width, height: height))
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
  }
}
