import AppKit
import Testing

@testable import Clipboard

@Suite struct MacClipboardTests {
  @Test func writesAndReadsTextOnAPrivatePasteboard() async {
    let clipboard = MacClipboard(name: NSPasteboard.Name("rdesk-test-\(UUID().uuidString)"))
    let before = await clipboard.changeCount()
    await clipboard.writeText("xin chào 👋")
    #expect(await clipboard.changeCount() != before)
    #expect(await clipboard.readText() == "xin chào 👋")
    await clipboard.release()
  }

  @Test func ignoresWhatPasswordManagersMarkConcealed() async {
    let clipboard = MacClipboard(name: NSPasteboard.Name("rdesk-test-\(UUID().uuidString)"))
    await clipboard.write("secret", adding: [NSPasteboard.PasteboardType("org.nspasteboard.ConcealedType")])
    #expect(await clipboard.readText() == nil)
    await clipboard.write("generated", adding: [NSPasteboard.PasteboardType("org.nspasteboard.TransientType")])
    #expect(await clipboard.readText() == nil)
    await clipboard.release()
  }
}
