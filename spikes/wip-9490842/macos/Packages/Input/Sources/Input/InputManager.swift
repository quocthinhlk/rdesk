import Foundation
import CoreGraphics
import SwiftProtobuf

/// Processes `rdesk.v1.InputEvent` messages from the viewer and posts equivalent
/// system events via `CGEvent` (macOS HID tap). All posting happens on a single serial
/// queue so that channel ordering is preserved.
public final class InputManager {

  /// Single serial queue for all input processing; preserves channel order.
  public let inputQueue = DispatchQueue(label: "rdesk.input.serial", qos: .userInteractive)

  /// CGEventSource backed by HID system state.
  private let eventSource: CGEventSource?

  /// Post location: the HID event tap.
  private let eventTapLocation = CGEventTapLocation.cghidEventTap

  /// Last processed sequence per channel for the unordered `input-motion` channel.
  private var processedSeqByChannel: [UInt64: UInt64] = [:]
  private let seqLock = NSLock()

  /// Currently active modifier flags (mirrors rdesk.v1.Modifier bits).
  private var modifierFlags: CGEventFlags = []

  /// Virtual keys currently held down (ReleaseAll).
  private var heldVirtualKeys: Set<CGKeyCode> = []
  private let heldKeysLock = NSLock()

  /// Mouse buttons currently held down (ReleaseAll / drag detection).
  private var heldMouseButtons: Set<UInt32> = []
  private let heldButtonsLock = NSLock()

  /// Screen geometry of the captured screen, in screen-space points. Origin top-left.
  private var screenGeometry: ScreenGeometry = .zero

  /// Whether Accessibility permission has been granted for this process.
  public private(set) var accessibilityGranted: Bool = false

  /// Whether secure event input is enabled.
  public private(set) var secureInputEnabled: Bool = false

  public init() {
    self.eventSource = CGEventSource(stateID: .hidSystemState)
    self.accessibilityGranted = self.eventSource != nil
    self.secureInputEnabled = IsSecureEventInputEnabled()
    print("[InputManager] accessibilityGranted=\(accessibilityGranted) secureInputEnabled=\(secureInputEnabled)")
  }

  public var isEnabled: Bool { accessibilityGranted }

  public func releaseAll() {
    inputQueue.async { [self] in
      heldKeysLock.lock()
      let keys = Array(heldVirtualKeys)
      heldVirtualKeys.removeAll()
      heldKeysLock.unlock()
      for key in keys {
        postKeyDown(key: key, flags: modifierFlags, down: false, repeatCount: 0)
      }
      heldButtonsLock.lock()
      let buttons = Array(heldMouseButtons)
      heldMouseButtons.removeAll()
      heldButtonsLock.unlock()
      for button in buttons {
        postMouseButton(button: button, down: false, clickCount: 0, deltaX: 0, deltaY: 0)
      }
    }
  }

  public func receive(_ event: Rdesk_V1_InputEvent, receivedAt t0: UInt64) {
    guard accessibilityGranted else { return }
    let start = CACurrentMediaTime()
    inputQueue.async { [weak self] in
      guard let self = self else { return }
      defer { self.recordLatency(start: start) }
      switch event.event {
      case .pointerMove(let pm): self.handlePointerMove(pm: pm, seq: event.seq)
      case .pointerButton(let btn): self.handlePointerButton(btn: btn, seq: event.seq)
      case .wheel(let wheel): self.handleWheel(wheel: wheel)
      case .key(let key): self.handleKey(key: key)
      case .textInput(let text): self.handleTextInput(text: text)
      case .releaseAll: self.handleReleaseAll()
      case .specialAction(let action): self.handleSpecialAction(action: action)
      case .unset: break
      }
    }
  }
}