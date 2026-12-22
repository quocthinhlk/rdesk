import AppKit
import Testing

@testable import Capture

@Suite struct CursorSnapshotTests {
  @Test func drawsThePointerAtOnePixelPerPoint() throws {
    let image = NSImage(size: NSSize(width: 20, height: 30), flipped: false) { rect in
      NSColor.black.setFill()
      rect.fill()
      return true
    }
    let png = try #require(CursorSnapshot.png(of: image))
    let rep = try #require(NSBitmapImageRep(data: png))
    #expect(rep.pixelsWide == 20)
    #expect(rep.pixelsHigh == 30)
  }

  /// Needs a window server; skipped on machines without one.
  @Test(.enabled(if: NSCursor.currentSystem != nil)) func readsTheSystemPointer() throws {
    let snapshot = try #require(CursorSnapshot.current())
    #expect(snapshot.width > 0 && snapshot.height > 0)
    #expect(snapshot.hotspotX < snapshot.width && snapshot.hotspotY < snapshot.height)
    #expect((0...1).contains(snapshot.x) && (0...1).contains(snapshot.y))
  }
}
