import AgentCore
import SwiftUI

/// Menu bar app. The real work happens in RDeskSessionHelper.
@main
struct RDeskApp: App {
  @StateObject private var appState = AppState()

  var body: some Scene {
    MenuBarExtra("RDesk", systemImage: "display") {
      VStack(alignment: .leading, spacing: 6) {
        Image(systemName: appState.iconName)
          .foregroundColor(appState.iconColor)
          .font(.title2)

        Divider()

        Section("Status") {
          Text(appState.statusText)
        }

        Section("Server") {
          Text(appState.serverURL)
        }

        Section("Device") {
          Text(appState.deviceName)
        }

        Section("Remote Access") {
          Button(appState.remoteAccessButtonTitle) {
            appState.pauseRemote(appState.remoteAccessActive ? false : true)
          }
        }

        Section("Permissions") {
          Button("Screen Recording") { appState.requestPermissions(for: .screenRecording) }
          Button("Accessibility") { appState.requestPermissions(for: .accessibility) }
        }

        Section("Settings") {
          Button("Open settings") { appState.openSettings() }
          Button("Open log folder") { appState.openLogFolder() }
        }

        Button("Exit") { NSApplication.shared.terminate(nil) }
          .keyboardShortcut("q")
      }
    }
  }
}

// MARK: - App State

final class AppState: ObservableObject {
  @Published var statusText: String = "Trạng thái: offline"
  @Published var serverURL: String = "https://example.com"
  @Published var deviceName: String = "MacBook"
  @Published var remoteAccessActive: Bool = false
  @Published var remoteAccessButtonTitle: String = "Tạm chặn truy cập từ xa"

  var iconName: String {
    sessionActive ? "lock.fill" : "circle.fill"
  }

  var iconColor: Color {
    sessionActive ? .red : .green
  }

  var sessionActive: Bool {
    statusText.contains("phiên") || statusText.contains("đang hoạt động")
  }

  func pauseRemote(_ pause: Bool) {
    remoteAccessActive = pause
    remoteAccessButtonTitle = pause ? "Tiếp tục truy cập từ xa" : "Tạm chặn truy cập từ xa"
  }

  func requestPermissions(for kind: PermissionKind) {
    switch kind {
    case .screenRecording:
      break
    case .accessibility:
      break
    }
  }

  func openSettings() {}
  func openLogFolder() {}

  enum PermissionKind {
    case screenRecording
    case accessibility
  }
}
