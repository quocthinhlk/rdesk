import AgentCore
import CoreGraphics
import Foundation
import RDProto

public enum MouseButton: Int, Sendable, Hashable {
  case left = 0, right = 1, center = 2, back = 3, forward = 4

  init?(_ type: Rdesk_V1_PointerButtonType) {
    switch type {
    case .left: self = .left
    case .right: self = .right
    case .middle: self = .center
    case .back: self = .back
    case .forward: self = .forward
    default: return nil
    }
  }
}

/// One event to post, in macOS terms. `point` is in global display coordinates (points, origin at
/// the top left of the main display), like `CGEvent.location`.
public enum SyntheticEvent: Sendable, Equatable {
  case key(CGKeyCode, down: Bool, flags: UInt64, autorepeat: Bool)
  case mouseMove(CGPoint, dragging: MouseButton?, flags: UInt64)
  case mouseButton(MouseButton, down: Bool, at: CGPoint, clickCount: Int, flags: UInt64)
  /// Pixel deltas with macOS signs: positive `dy` scrolls up, positive `dx` scrolls left.
  case scroll(dx: Int32, dy: Int32, at: CGPoint, flags: UInt64)
  case text(String)
}

/// Delivers synthetic events to the system. `CGEventPoster` is the real one.
public protocol EventPoster: Sendable {
  func post(_ event: SyntheticEvent)
}

/// Turns the viewer's InputEvents into macOS events (docs/PROTOCOL.md §2.5). Coordinates are
/// fractions of the captured display; keys are W3C codes. It remembers what is held down so that
/// `releaseAll` leaves nothing pressed on the Mac.
public actor MacInputInjector: InputInjector {
  private let poster: any EventPoster
  private let displayBounds: @Sendable () -> CGRect
  private var heldKeys: Set<CGKeyCode> = []
  private var heldButtons: [MouseButton] = []
  private var lastPoint: CGPoint?

  /// - Parameter displayBounds: the captured display in global coordinates; the main display by default.
  public init(
    poster: any EventPoster = CGEventPoster(),
    displayBounds: @escaping @Sendable () -> CGRect = { CGDisplayBounds(CGMainDisplayID()) }
  ) {
    self.poster = poster
    self.displayBounds = displayBounds
  }

  public func handle(_ event: Rdesk_V1_InputEvent) {
    switch event.event {
    case .pointerMove(let move)?:
      let point = point(x: move.x, y: move.y)
      lastPoint = point
      poster.post(.mouseMove(point, dragging: heldButtons.first, flags: flags(0)))
    case .pointerButton(let b)?:
      guard let button = MouseButton(b.button) else { return }
      let point = point(x: b.x, y: b.y)
      lastPoint = point
      let clicks = max(1, Int(b.clickCount))
      if b.down {
        if !heldButtons.contains(button) { heldButtons.append(button) }
        poster.post(.mouseButton(button, down: true, at: point, clickCount: clicks, flags: flags(0)))
      } else if let index = heldButtons.firstIndex(of: button) {
        heldButtons.remove(at: index)
        poster.post(.mouseButton(button, down: false, at: point, clickCount: clicks, flags: flags(0)))
      }
    case .wheel(let wheel)?:
      let point = point(x: wheel.x, y: wheel.y)
      // Browser deltas grow downwards and rightwards; macOS scroll deltas the other way.
      let dx = Int32(clamping: Int((-wheel.dx).rounded()))
      let dy = Int32(clamping: Int((-wheel.dy).rounded()))
      guard dx != 0 || dy != 0 else { return }
      poster.post(.scroll(dx: dx, dy: dy, at: point, flags: flags(0)))
    case .key(let key)?:
      guard let code = KeyMap.virtualKey(for: key.code) else { return }
      if key.down {
        heldKeys.insert(code)
      } else {
        // A release we never saw pressed (pressed before the session) is not sent.
        guard heldKeys.remove(code) != nil else { return }
      }
      poster.post(.key(code, down: key.down, flags: flags(key.modifiers), autorepeat: key.down && key.repeat))
    case .textInput(let text)?:
      guard !text.text.isEmpty else { return }
      poster.post(.text(text.text))
    case .releaseAll?:
      releaseAll()
    case nil:
      break
    }
  }

  public func releaseAll() {
    let point = lastPoint ?? CGPoint(x: displayBounds().midX, y: displayBounds().midY)
    for button in heldButtons.reversed() {
      poster.post(.mouseButton(button, down: false, at: point, clickCount: 1, flags: 0))
    }
    heldButtons = []
    // Ordinary keys first, modifiers last, as a person would let go; each release carries the
    // modifiers still held after it.
    let isModifier = { (key: CGKeyCode) in KeyMap.modifierFlag(for: key) == nil ? 0 : 1 }
    for key in heldKeys.sorted(by: { (isModifier($0), $0) < (isModifier($1), $1) }) {
      heldKeys.remove(key)
      if key != KeyMap.capsLock { poster.post(.key(key, down: false, flags: flags(0), autorepeat: false)) }
    }
  }

  /// A fraction of the display to global coordinates, kept inside the display.
  private func point(x: Float, y: Float) -> CGPoint {
    let bounds = displayBounds()
    let fx = CGFloat(min(max(x, 0), 1))
    let fy = CGFloat(min(max(y, 0), 1))
    return CGPoint(
      x: min(bounds.minX + fx * bounds.width, bounds.maxX - 1),
      y: min(bounds.minY + fy * bounds.height, bounds.maxY - 1))
  }

  /// Modifier flags: the modifier keys held down here, plus those the viewer reports (a modifier
  /// pressed before the page had focus is only known from the bits).
  private func flags(_ modifiers: UInt32) -> UInt64 {
    var flags: CGEventFlags = []
    for key in heldKeys {
      if let flag = KeyMap.modifierFlag(for: key) { flags.insert(flag) }
    }
    if modifiers & UInt32(Rdesk_V1_Modifier.shift.rawValue) != 0 { flags.insert(.maskShift) }
    if modifiers & UInt32(Rdesk_V1_Modifier.control.rawValue) != 0 { flags.insert(.maskControl) }
    if modifiers & UInt32(Rdesk_V1_Modifier.alt.rawValue) != 0 { flags.insert(.maskAlternate) }
    if modifiers & UInt32(Rdesk_V1_Modifier.meta.rawValue) != 0 { flags.insert(.maskCommand) }
    if modifiers & UInt32(Rdesk_V1_Modifier.capsLock.rawValue) != 0 { flags.insert(.maskAlphaShift) }
    return flags.rawValue
  }
}
