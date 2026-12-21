import Foundation
import CoreGraphics

// MARK: - SpecialAction posting

extension InputManager {

  func handleSpecialAction(action: Rdesk_V1_SpecialAction) {
    switch action {
    case .lockScreen: postSpecialLockScreen()
    case .missionControl: postSpecialMissionControl()
    case .appSwitcher: postSpecialAppSwitcher()
    case .spotlight: postSpecialSpotlight()
    case .forceQuit: postSpecialForceQuit()
    case .showDesktop: postSpecialShowDesktop()
    case .unset: break
    }
  }

  func postSpecialLockScreen() {
    // Ctrl+Cmd+Q
    let q: CGKeyCode = "KeyQ".cgKeyCode() ?? 0
    postKeyDown(key: q, flags: modifierFlagsFor([.maskControl, .maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: q, flags: modifierFlagsFor([.maskControl, .maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialMissionControl() {
    // Ctrl+Up
    let up: CGKeyCode = "ArrowUp".cgKeyCode() ?? 0
    postKeyDown(key: up, flags: modifierFlagsFor([.maskControl]), down: true, repeatCount: 0)
    postKeyDown(key: up, flags: modifierFlagsFor([.maskControl]), down: false, repeatCount: 0)
  }

  func postSpecialAppSwitcher() {
    // Hold Cmd + Tab (Cmd held down, Tab press+release, leave Cmd held)
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    let tab: CGKeyCode = "Tab".cgKeyCode() ?? 0
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: tab, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: tab, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialSpotlight() {
    // Cmd+Space
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    let space: CGKeyCode = "Space".cgKeyCode() ?? 0
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: space, flags: modifierFlagsFor([.maskCommand]), down: true, repeatCount: 0)
    postKeyDown(key: space, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
    postKeyDown(key: cmd, flags: modifierFlagsFor([.maskCommand]), down: false, repeatCount: 0)
  }

  func postSpecialForceQuit() {
    // Cmd+Opt+Esc
    let esc: CGKeyCode = "Escape".cgKeyCode() ?? 0
    let cmd: CGKeyCode = "MetaLeft".cgKeyCode() ?? 0
    postKeyDown(key: esc, flags: modifierFlagsFor([.maskCommand, .maskAlternate]), down: true, repeatCount: 0)
    postKeyDown(key: esc, flags: modifierFlagsFor([.maskCommand, .maskAlternate]), down: false, repeatCount: 0)
  }

  func postSpecialShowDesktop() {
    // F11 or Cmd+F3
    let f11: CGKeyCode = "F11".cgKeyCode() ?? 0
    postKeyDown(key: f11, flags: 0, down: true, repeatCount: 0)
    postKeyDown(key: f11, flags: 0, down: false, repeatCount: 0)
  }
}

// MARK: - Helper convenience

func modifierFlagsFor(_ masks: [CGEventFlags]) -> UInt32 {
  var result: UInt32 = 0
  for m in masks {
    result |= UInt32(m.rawValue & CGEventFlags.masked())
  }
  return result
}