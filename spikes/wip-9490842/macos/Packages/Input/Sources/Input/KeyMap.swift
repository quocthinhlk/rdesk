import Foundation

// MARK: - W3C KeyboardEvent.code → CGKeyCode (kVK) mapping

/// Complete mapping of W3c `KeyboardEvent.code` values to macOS virtual key codes (kVK).
private let w3cKeyMap: [String: CGKeyCode] = [
  // Letters
  "KeyA": 0x00, "KeyB": 0x0B, "KeyC": 0x08, "KeyD": 0x02, "KeyE": 0x0E,
  "KeyF": 0x03, "KeyG": 0x05, "KeyH": 0x04, "KeyI": 0x34, "KeyJ": 0x26,
  "KeyK": 0x28, "KeyL": 0x25, "KeyM": 0x2E, "KeyN": 0x2D, "KeyO": 0x31,
  "KeyP": 0x35, "KeyQ": 0x0C, "KeyR": 0x0F, "KeyS": 0x01, "KeyT": 0x11,
  "KeyU": 0x20, "KeyV": 0x09, "KeyW": 0x0D, "KeyX": 0x07, "KeyY": 0x10,
  "KeyZ": 0x06,

  // Digits
  "Digit0": 0x1D, "Digit1": 0x12, "Digit2": 0x13, "Digit3": 0x14, "Digit4": 0x15,
  "Digit5": 0x17, "Digit6": 0x16, "Digit7": 0x1A, "Digit8": 0x1C, "Digit9": 0x19,

  // Punctuation / symbols (US layout)
  "Backquote": 0x32, "Minus": 0x1B, "Equal": 0x18, "Backslash": 0x2A,
  "BracketLeft": 0x21, "BracketRight": 0x1E, "Semicolon": 0x29, "Quote": 0x27,
  "Comma": 0x2B, "Period": 0x2F, "Slash": 0x2C,

  // Whitespace / control
  "Space": 0x31, "Tab": 0x30, "Enter": 0x24, "Escape": 0x35, "Backspace": 0x33,
  "Delete": 0x75,

  // Modifiers (left/right)
  "ShiftLeft": 0x38, "ShiftRight": 0x3C,
  "ControlLeft": 0x3B, "ControlRight": 0x3E,
  "AltLeft": 0x3A, "AltRight": 0x3D,
  "MetaLeft": 0x37, "MetaRight": 0x36,
  "CapsLock": 0x39,

  // Function keys F1–F20
  "F1": 0x7A, "F2": 0x78, "F3": 0x63, "F4": 0x76, "F5": 0x60,
  "F6": 0x61, "F7": 0x62, "F8": 0x64, "F9": 0x65, "F10": 0x6D,
  "F11": 0x67, "F12": 0x6F, "F13": 0x69, "F14": 0x6B, "F15": 0x71,
  "F16": 0x6A, "F17": 0x40, "F18": 0x4F, "F19": 0x50, "F20": 0x5A,

  // Arrow keys
  "ArrowUp": 0x7E, "ArrowDown": 0x7D, "ArrowLeft": 0x7B, "ArrowRight": 0x7C,

  // Navigation cluster
  "Home": 0x73, "End": 0x77, "PageUp": 0x74, "PageDown": 0x79,
  "Insert": 0x72,

  // Numpad
  "NumLock": 0x47, "Numpad0": 0x52, "Numpad1": 0x53, "Numpad2": 0x54,
  "Numpad3": 0x55, "Numpad4": 0x56, "Numpad5": 0x57, "Numpad6": 0x58,
  "Numpad7": 0x59, "Numpad8": 0x5B, "Numpad9": 0x5C,
  "NumpadAdd": 0x45, "NumpadSubtract": 0x4E, "NumpadMultiply": 0x43,
  "NumpadDivide": 0x4B, "NumpadDecimal": 0x41, "NumpadEnter": 0x4C,
  "NumpadEqual": 0x51,

  // ISO (IntlBackslash)
  "IntlBackslash": 0x0A,

  // JIS basic
  "IntlRo": 0x2A, "IntlYen": 0x2A, "Convert": 0x2B, "NonConvert": 0x2C,
  "KanaMode": 0x6D,
]

extension String {
  func cgKeyCode() -> CGKeyCode? { w3cKeyMap[self] }
}