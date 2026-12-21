import AgentCore
import Foundation

/// User-facing text of the Mac app. Every visible string is English, like the web client.
enum Strings {
  static let appName = "RDesk"
  static let openWindow = "Open RDesk…"
  static let settings = "Settings…"
  static let quit = "Quit RDesk"
  static let quitHint = "Quitting RDesk also stops remote control until you open it again."
  static let notEnrolled = "This Mac is not enrolled"
  static let helperStarting = "Starting the RDesk service…"
  static let cancel = "Cancel"

  enum Status {
    static func text(_ status: ConnectionStatus) -> String {
      switch status {
      case .idle: return "Not connected"
      case .connecting: return "Connecting…"
      case .online: return "Online, ready for remote control"
      case .waiting(let retryAt, _): return "Disconnected, retrying at \(time(retryAt))"
      case .awaitingApproval: return "Waiting for the device to be approved"
      case .asleep: return "The Mac is asleep"
      case .revoked: return "Access has been revoked"
      case .replaced: return "This device is in use by another copy of RDesk"
      }
    }

    static func time(_ date: Date) -> String {
      date.formatted(date: .omitted, time: .standard)
    }
  }

  enum Enroll {
    static let title = "Enroll this Mac"
    static let intro =
      "Create a token on the Tokens page of the RDesk website, then paste it here. Each token is for one Mac; the token's lifetime is how long this Mac can be controlled."
    static let server = "Server"
    static let changeServer = "Change the server in Settings"
    static let token = "Token"
    static let tokenPlaceholder = "rdt_…"
    static let deviceName = "Mac name"
    static let check = "Check token"
    static let confirmTitle = "Confirm enrollment"
    static let organization = "Organization"
    static let account = "Account"
    static let accessUntil = "Access until"
    static let forever = "Forever"
    static let confirm = "Enroll this Mac"
    static func revoked(at date: Date) -> String {
      "This Mac's access was revoked or expired at \(date.formatted(date: .abbreviated, time: .shortened)). Enter a new token."
    }
  }

  enum Device {
    static let title = "This Mac"
    static let status = "Status"
    static let name = "Name on the web"
    static let server = "Server"
    static let account = "Account"
    static let accessUntil = "Access until"
    static let key = "Device key"
    static let keyEnclave = "Secure Enclave"
    static let keySoftware = "Keychain (software)"
    static let pending = "The device is waiting for approval."
    static let reconnect = "Reconnect"
    static let unenroll = "Unenroll this Mac…"
    static let unenrollTitle = "Unenroll this Mac?"
    static let unenrollMessage =
      "The Mac disconnects and its device key is deleted. To use it again, enter a new token. Revoke the old token on the website."
    static let unenrollConfirm = "Unenroll"
  }

  enum Permissions {
    static let title = "macOS permissions"
    static let intro =
      "Needed for remote control: Screen Recording to see the Mac's screen, Accessibility to control the mouse and keyboard."
    static let granted = "Granted"
    static let missing = "Not granted"
    static let request = "Request access"
    static let openSettings = "Open System Settings"
    static func name(_ kind: PermissionKind) -> String {
      switch kind {
      case .screenRecording: return "Screen Recording"
      case .accessibility: return "Accessibility"
      }
    }
    static func settingsURL(_ kind: PermissionKind) -> URL? {
      switch kind {
      case .screenRecording:
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
      case .accessibility:
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
      }
    }
  }

  enum Background {
    static let requiresApproval =
      "macOS is blocking the RDesk background service. Turn on RDesk in System Settings → General → Login Items."
    static let notFound = "The background service is missing from the app bundle. Reinstall RDesk."
    static let openLoginItems = "Open Login Items"
  }

  enum Settings {
    static let launchAtLogin = "Launch at login"
    static let launchAtLoginHint = "When off, the Mac can be controlled only while RDesk is open."
    static let openWindow = "Open the RDesk window at startup"
    static let keepAwake = "Keep the Mac awake"
    static let keepAwakeHint =
      "The display still turns off and locks as usual. Closing a MacBook lid still puts it to sleep."
    static let notify = "Notify me about remote sessions"
    static let server = "Server address"
    static let save = "Save"
    static let changeServerTitle = "Change server?"
    static let changeServerMessage = "This Mac is enrolled with another server. Changing the server unenrolls this Mac."
    static let changeServerConfirm = "Change and unenroll"
    static let saved = "Saved."
  }

  enum Session {
    static let title = "Remote session"
    static func controlledBy(_ viewer: String) -> String {
      viewer.isEmpty ? "This Mac is being controlled" : "Being controlled from \(viewer)"
    }
    static func since(_ date: Date) -> String {
      "Since \(date.formatted(date: .omitted, time: .shortened))"
    }
    static let direct = "Direct connection"
    static let relay = "Through the relay server"
    static let disconnect = "Disconnect"
  }

  enum Notify {
    static let sessionTitle = "Remote control request"
    static func sessionDeclined(_ viewer: String) -> String {
      let from = viewer.isEmpty ? "" : " from \(viewer)"
      return "A request\(from) was declined: grant RDesk Screen Recording and Accessibility in System Settings."
    }
    static let startedTitle = "Remote session started"
    static func started(_ viewer: String) -> String {
      let from = viewer.isEmpty ? "" : " from \(viewer)"
      return "This Mac is being controlled\(from). Use Disconnect in the RDesk menu to end it."
    }
    static let endedTitle = "Remote session ended"
    static func ended(_ cause: SessionEndCause) -> String {
      switch cause {
      case .viewerDisconnected: return "The viewer disconnected."
      case .endedOnMac: return "You ended the session on this Mac."
      case .takenOver: return "Another browser took over the session."
      case .connectionFailed: return "The connection to the viewer was lost."
      case .viewerLost: return "The viewer stopped responding."
      case .serverLost: return "The connection to the server was lost."
      case .maxDuration: return "The session reached its time limit."
      case .revoked: return "This Mac's access was revoked."
      case .serverShutdown: return "The server is restarting."
      case .error: return "The session ended because of an error."
      }
    }
    static let revokedTitle = "RDesk lost access"
    static let revokedBody = "This Mac's token was revoked or expired. Open RDesk and enter a new token."
  }

  enum Errors {
    static let serverURLInvalid = "Invalid server address. Use the form https://server-name."
    static let loginItem = "Could not change the launch-at-login setting."
  }

  static func message(for error: Error) -> String {
    guard let error = error as? HelperError else { return "Something went wrong. Please try again." }
    switch error.code {
    case .tokenInvalid: return "The token is invalid, already used, revoked or expired."
    case .rateLimited: return "Too many attempts. Wait a minute and try again."
    case .serverURLInvalid: return Errors.serverURLInvalid
    case .network: return "Cannot reach the server. Check the Internet connection and the server address."
    case .server: return "The server has a problem. Please try again later."
    case .rejected: return "The server rejected the enrollment."
    case .alreadyEnrolled: return "This Mac is already enrolled. Unenroll it before entering a new token."
    case .keyUnavailable: return "Could not create the device key in the Keychain."
    case .notEnrolled: return "This Mac is not enrolled."
    case .helperUnavailable: return "Cannot reach the RDesk background service."
    case .internalError: return "Something went wrong. Please try again."
    }
  }
}
