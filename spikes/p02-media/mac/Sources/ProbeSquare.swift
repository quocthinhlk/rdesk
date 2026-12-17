import AppKit

/// The square in the bottom-left corner that flashes magenta for 200 ms when pinged.
@MainActor
final class ProbeSquare {
  private static let side: CGFloat = 64
  private let panel: NSPanel
  private var revert: Task<Void, Never>?

  init() {
    panel = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: Self.side, height: Self.side),
      styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
    panel.level = .screenSaver
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
    panel.ignoresMouseEvents = true
    panel.hidesOnDeactivate = false
    panel.hasShadow = false
    panel.backgroundColor = .black
  }

  /// Centre of the square as a fraction of the captured display, origin at the top left.
  var position: (x: Double, y: Double) {
    let size = NSScreen.screens.first?.frame.size ?? CGSize(width: 1, height: 1)
    return (Self.side / 2 / size.width, 1 - Self.side / 2 / size.height)
  }

  func show() {
    // The first screen is the main display, whose origin is (0, 0).
    panel.setFrameOrigin(.zero)
    panel.orderFrontRegardless()
  }

  func hide() { panel.orderOut(nil) }

  func flash() {
    panel.backgroundColor = NSColor(srgbRed: 1, green: 0, blue: 1, alpha: 1)
    panel.displayIfNeeded()
    revert?.cancel()
    revert = Task {
      try? await Task.sleep(for: .milliseconds(200))
      if !Task.isCancelled { panel.backgroundColor = .black }
    }
  }
}
