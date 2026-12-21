import Foundation
import CoreGraphics

/// InputManager extensions that post `CGEvent`s to the HID event tap.
extension InputManager {

  func postPointerMove(point: CGPoint, buttonMask: UInt32) {
    guard let source = eventSource else { return }
    let isDragging = !heldMouseButtons.isEmpty
    let mouseType: CGEventType = isDragging ? .leftMouseDragged : .mouseMoved
    guard let event = CGEvent(source: source, mouseType: mouseType, mouseCursorPosition: point, mouseButton: .left) else { return }
    event.flags = CGEventFlags(rawValue: modifierFlags)
    event.post(tap: eventTapLocation)
    source.flushEvents()
  }

  func postMouseButton(button: CGMouseButton, down: Bool, clickCount: UInt32, deltaX: Double, deltaY: Double) {
    guard let source = eventSource else { return }
    let downType: CGEventType = down ? .leftMouseDown : .leftMouseUp
    guard let event = CGEvent(source: source, mouseType: downType, mouseCursorPosition: .zero, mouseButton: button) else { return }
    event.setIntegerValueField(.clickState, value: Int64(down ? Int(clickCount) : 0))
    event.flags = CGEventFlags(rawValue: modifierFlags)
    event.post(tap: eventTapLocation)
    source.flushEvents()
  }

  func postWheel(point: CGPoint, dx: Double, dy: Double) {
    guard let source = eventSource else { return }
    let wheel1: Int32 = Int32(-dy)
    let wheel2: Int32 = Int32(-dx)
    guard let event = CGEvent(scrollWheelEvent2Source: source, units: .pixel, wheelCount: 2, wheel1: wheel1, wheel2: wheel2, wheel3: 0) else { return }
    event.flags = CGEventFlags(rawValue: modifierFlags)
    event.location = point
    event.post(tap: eventTapLocation)
    source.flushEvents()
  }

  func postKeyDown(key: CGKeyCode, flags: CGEventFlags, down: Bool, repeatCount: Int16) {
    guard let source = eventSource else { return }
    guard let event = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: down) else { return }
    event.flags = flags
    if down {
      event.setIntegerValueField(.keyboardEventAutorepeat, value: Int64(repeatCount))
    }
    event.post(tap: eventTapLocation)
    source.flushEvents()
  }

  func postSpecialLockScreen() {
    let q: CGKeyCode = "KeyQ".cgKeyCode() ?? 0
    postKeyDown(key: q, flags: modifierFlagsFor([.maskControl, .maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: q, flags: modifierFlagsFor([.maskControl, .maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialMissionControl() {
    let up: CGKeyCode = "ArrowUp".cgKeyCode() ?? 0
    postKeyDown(key: up, flags: modifierFlagsFor([.maskControl]), down: true, repeatCount: 0)
    postKeyDown(key: up, flags: modifierFlagsFor([.maskControl]), down: false, repeatCount: 0)
  }

  func postSpecialAppSwitcher() {
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    let tab: CGKeyCode = "Tab".cgKeyCode() ?? 0
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: tab, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: tab, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialSpotlight() {
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    let space: CGKeyCode = "Space".cgKeyCode() ?? 0
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: space, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: space, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialForceQuit() {
    let esc: CGKeyCode = "Escape".cgKeyCode() ?? 0
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    postKeyDown(key: esc, flags: modifierFlagsFor([.maskCommand, .maskAlternate]), down: true, repeatCount: 0)
    postKeyDown(key: esc, flags: modifierFlagsFor([.maskCommand, .maskAlternate]), down: false, repeatCount: 0)
  }

  func postSpecialShowDesktop() {
    let f11: CGKeyCode = "F11".cgKeyCode() ?? 0
    postKeyDown(key: f11, flags: [], down: true, repeatCount: 0)
    postKeyDown(key: f11, flags: [], down: false, repeatCount: 0)
  }
}

func modifierFlagsFor(_ masks: [CGEventFlags]) -> CGEventFlags {
  var result: CGEventFlags = []
  for m in masks { result.insert(m) }
  return result
}