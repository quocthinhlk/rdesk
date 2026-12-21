import AgentCore
import AppKit
import SwiftUI

/// Menu bar app: enrollment, status and settings. The connection lives in RDeskSessionHelper.
@main
struct RDeskApp: App {
  @NSApplicationDelegateAdaptor private var delegate: AppDelegate
  @State private var model = AppModel()

  init() {
    AppDelegate.model = model
  }

  var body: some Scene {
    MenuBarExtra {
      MenuContent(model: model)
    } label: {
      MenuBarLabel(model: model)
    }

    Window(Strings.appName, id: "main") {
      MainWindow(model: model)
    }
    .windowResizability(.contentSize)

    Settings {
      SettingsView(model: model)
    }
  }
}

/// Stops the helper before the app quits, whichever way the user quits.
final class AppDelegate: NSObject, NSApplicationDelegate {
  @MainActor static var model: AppModel?
  private var stopping = false

  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    guard !stopping, let model = Self.model else { return .terminateNow }
    stopping = true
    Task { @MainActor in
      await model.stopHelper()
      sender.reply(toApplicationShouldTerminate: true)
    }
    return .terminateLater
  }
}
