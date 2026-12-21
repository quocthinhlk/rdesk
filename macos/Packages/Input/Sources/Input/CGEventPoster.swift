import CoreGraphics

/// Posts synthetic events to the HID event tap. Needs the Accessibility permission; without it
/// macOS drops the events silently.
public struct CGEventPoster: EventPoster, @unchecked Sendable {
  private let source: CGEventSource?

  public init() {
    source = CGEventSource(stateID: .hidSystemState)
    // Local mouse and keyboard keep working while remote events arrive.
    source?.localEventsSuppressionInterval = 0
  }

  public func post(_ event: SyntheticEvent) {
    switch event {
    case .key(let code, let down, let flags, let autorepeat):
      guard let e = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: down) else { return }
      e.flags = CGEventFlags(rawValue: flags)
      if autorepeat { e.setIntegerValueField(.keyboardEventAutorepeat, value: 1) }
      e.post(tap: .cghidEventTap)
    case .mouseMove(let point, let dragging, let flags):
      let type: CGEventType
      switch dragging {
      case nil: type = .mouseMoved
      case .left?: type = .leftMouseDragged
      case .right?: type = .rightMouseDragged
      default: type = .otherMouseDragged
      }
      let button = CGMouseButton(rawValue: UInt32(dragging?.rawValue ?? 0)) ?? .left
      guard let e = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: point, mouseButton: button)
      else { return }
      e.flags = CGEventFlags(rawValue: flags)
      e.post(tap: .cghidEventTap)
    case .mouseButton(let button, let down, let point, let clicks, let flags):
      let type: CGEventType
      switch button {
      case .left: type = down ? .leftMouseDown : .leftMouseUp
      case .right: type = down ? .rightMouseDown : .rightMouseUp
      default: type = down ? .otherMouseDown : .otherMouseUp
      }
      guard let cgButton = CGMouseButton(rawValue: UInt32(button.rawValue)),
        let e = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: point, mouseButton: cgButton)
      else { return }
      e.setIntegerValueField(.mouseEventClickState, value: Int64(clicks))
      e.flags = CGEventFlags(rawValue: flags)
      e.post(tap: .cghidEventTap)
    case .scroll(let dx, let dy, let point, let flags):
      guard
        let e = CGEvent(
          scrollWheelEvent2Source: source, units: .pixel, wheelCount: 2, wheel1: dy, wheel2: dx, wheel3: 0)
      else { return }
      e.location = point
      e.flags = CGEventFlags(rawValue: flags)
      e.post(tap: .cghidEventTap)
    case .text(let text):
      // A keyboard event carries at most 20 UTF-16 units of text.
      let units = Array(text.utf16)
      var start = 0
      while start < units.count {
        let chunk = Array(units[start..<min(start + 20, units.count)])
        start += chunk.count
        for down in [true, false] {
          guard let e = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: down) else { continue }
          e.keyboardSetUnicodeString(stringLength: chunk.count, unicodeString: chunk)
          e.post(tap: .cghidEventTap)
        }
      }
    }
  }
}
