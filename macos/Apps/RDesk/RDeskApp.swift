import AgentCore
import SwiftUI

/// Menu bar app. The real work happens in RDeskSessionHelper.
@main
struct RDeskApp: App {
  private let version = AgentVersion(info: Bundle.main.infoDictionary)

  var body: some Scene {
    MenuBarExtra("RDesk", systemImage: "display") {
      Text("RDesk \(version.description)")
      Divider()
      Button("Thoát RDesk") { NSApplication.shared.terminate(nil) }
        .keyboardShortcut("q")
    }
  }
}
