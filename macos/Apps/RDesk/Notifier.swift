import Foundation
import UserNotifications

/// Local notifications about sessions and lost access. Never carries content typed or copied on the Mac.
@MainActor
final class Notifier {
  private var center: UNUserNotificationCenter { UNUserNotificationCenter.current() }

  func requestAuthorization() async {
    _ = try? await center.requestAuthorization(options: [.alert, .sound])
  }

  func post(title: String, body: String) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    center.add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
  }
}
