import CoreGraphics
import Foundation
import RDProto
import Testing

@testable import Input

final class RecordingPoster: EventPoster, @unchecked Sendable {
  private let lock = NSLock()
  private var events: [SyntheticEvent] = []
  func post(_ event: SyntheticEvent) { lock.withLock { events.append(event) } }
  var posted: [SyntheticEvent] { lock.withLock { events } }
}

private func event(_ payload: Rdesk_V1_InputEvent.OneOf_Event) -> Rdesk_V1_InputEvent {
  var e = Rdesk_V1_InputEvent()
  e.event = payload
  return e
}

private func key(_ code: String, down: Bool, modifiers: Rdesk_V1_Modifier...) -> Rdesk_V1_InputEvent {
  event(
    .key(
      .with {
        $0.code = code
        $0.down = down
        $0.modifiers = modifiers.reduce(0) { $0 | UInt32($1.rawValue) }
      }))
}

@Suite struct KeyMapTests {
  @Test func mapsPhysicalKeys() {
    #expect(KeyMap.virtualKey(for: "KeyA") == 0x00)
    #expect(KeyMap.virtualKey(for: "KeyC") == 0x08)
    #expect(KeyMap.virtualKey(for: "Digit0") == 0x1D)
    #expect(KeyMap.virtualKey(for: "Enter") == 0x24)
    #expect(KeyMap.virtualKey(for: "Backspace") == 0x33)
    #expect(KeyMap.virtualKey(for: "Delete") == 0x75)
    #expect(KeyMap.virtualKey(for: "MetaLeft") == 0x37)
    #expect(KeyMap.virtualKey(for: "ArrowUp") == 0x7E)
    #expect(KeyMap.virtualKey(for: "F12") == 0x6F)
    #expect(KeyMap.virtualKey(for: "NumpadEnter") == 0x4C)
    #expect(KeyMap.virtualKey(for: "Unidentified") == nil)
  }

  @Test func coversEveryLetterAndDigitOnce() {
    let letters = (UnicodeScalar("A").value...UnicodeScalar("Z").value).map { "Key\(Character(UnicodeScalar($0)!))" }
    let digits = (0...9).map { "Digit\($0)" }
    let codes = (letters + digits).compactMap(KeyMap.virtualKey(for:))
    #expect(codes.count == 36)
    #expect(Set(codes).count == 36)
  }

  @Test func knowsModifierFlags() {
    #expect(KeyMap.modifierFlag(for: 0x37) == .maskCommand)
    #expect(KeyMap.modifierFlag(for: 0x3E) == .maskControl)
    #expect(KeyMap.modifierFlag(for: 0x00) == nil)
  }
}

@Suite struct MacInputInjectorTests {
  let poster = RecordingPoster()
  // A display at (100, 50), 1000 x 500 points.
  var injector: MacInputInjector {
    MacInputInjector(poster: poster, displayBounds: { CGRect(x: 100, y: 50, width: 1000, height: 500) })
  }

  @Test func mapsFractionsToTheDisplayAndDrags() async {
    let inj = injector
    await inj.handle(
      event(
        .pointerMove(
          .with {
            $0.x = 0.5; $0.y = 0.5
          })))
    await inj.handle(
      event(
        .pointerButton(
          .with {
            $0.button = .left
            $0.down = true
            $0.clickCount = 2
            $0.x = 0.5
            $0.y = 0.5
          })))
    await inj.handle(
      event(
        .pointerMove(
          .with {
            $0.x = 1; $0.y = 1
          })))
    await inj.handle(
      event(
        .pointerButton(
          .with {
            $0.button = .left; $0.x = 1; $0.y = 1
          })))
    await inj.handle(
      event(
        .pointerMove(
          .with {
            $0.x = 0; $0.y = 0
          })))
    #expect(
      poster.posted == [
        .mouseMove(CGPoint(x: 600, y: 300), dragging: nil, flags: 0),
        .mouseButton(.left, down: true, at: CGPoint(x: 600, y: 300), clickCount: 2, flags: 0),
        .mouseMove(CGPoint(x: 1099, y: 549), dragging: .left, flags: 0),
        .mouseButton(.left, down: false, at: CGPoint(x: 1099, y: 549), clickCount: 1, flags: 0),
        .mouseMove(CGPoint(x: 100, y: 50), dragging: nil, flags: 0),
      ])
  }

  @Test func ignoresReleasesItNeverSawPressed() async {
    let inj = injector
    await inj.handle(event(.pointerButton(.with { $0.button = .right })))
    await inj.handle(key("KeyA", down: false))
    #expect(poster.posted.isEmpty)
  }

  @Test func addsHeldModifiersAndReportedBits() async {
    let inj = injector
    await inj.handle(key("MetaLeft", down: true, modifiers: .meta))
    await inj.handle(key("KeyC", down: true, modifiers: .meta))
    await inj.handle(key("KeyC", down: false, modifiers: .meta))
    await inj.handle(key("MetaLeft", down: false))
    // Shift held since before the page had focus: only the bit tells.
    await inj.handle(key("KeyA", down: true, modifiers: .shift))
    let cmd = CGEventFlags.maskCommand.rawValue
    #expect(
      poster.posted == [
        .key(0x37, down: true, flags: cmd, autorepeat: false),
        .key(0x08, down: true, flags: cmd, autorepeat: false),
        .key(0x08, down: false, flags: cmd, autorepeat: false),
        .key(0x37, down: false, flags: 0, autorepeat: false),
        .key(0x00, down: true, flags: CGEventFlags.maskShift.rawValue, autorepeat: false),
      ])
  }

  @Test func marksAutorepeat() async {
    let inj = injector
    await inj.handle(key("KeyX", down: true))
    await inj.handle(
      event(
        .key(
          .with {
            $0.code = "KeyX"
            $0.down = true
            $0.repeat = true
          })))
    #expect(poster.posted.last == .key(0x07, down: true, flags: 0, autorepeat: true))
  }

  @Test func scrollsWithMacSigns() async {
    let inj = injector
    await inj.handle(
      event(
        .wheel(
          .with {
            $0.dx = 10; $0.dy = 48.4; $0.x = 0.5; $0.y = 0.5
          })))
    await inj.handle(event(.wheel(.with { $0.dy = 0.2 })))
    #expect(poster.posted == [.scroll(dx: -10, dy: -48, at: CGPoint(x: 600, y: 300), flags: 0)])
  }

  @Test func releaseAllLetsGoOfEverything() async {
    let inj = injector
    await inj.handle(key("ShiftLeft", down: true, modifiers: .shift))
    await inj.handle(key("KeyA", down: true, modifiers: .shift))
    await inj.handle(
      event(
        .pointerButton(
          .with {
            $0.button = .right; $0.down = true; $0.x = 0.25; $0.y = 0.5
          })))
    let before = poster.posted.count
    await inj.handle(event(.releaseAll(Rdesk_V1_ReleaseAll())))
    let released = Array(poster.posted.dropFirst(before))
    #expect(released.first == .mouseButton(.right, down: false, at: CGPoint(x: 350, y: 300), clickCount: 1, flags: 0))
    // The letter goes up before the modifier.
    #expect(
      released.dropFirst() == [
        .key(0x00, down: false, flags: CGEventFlags.maskShift.rawValue, autorepeat: false),
        .key(0x38, down: false, flags: 0, autorepeat: false),
      ])
    // Nothing is held any more.
    await inj.releaseAll()
    #expect(poster.posted.count == before + 3)
  }

  @Test func typesText() async {
    let inj = injector
    await inj.handle(event(.textInput(.with { $0.text = "héllo" })))
    await inj.handle(event(.textInput(.with { $0.text = "" })))
    #expect(poster.posted == [.text("héllo")])
  }
}
