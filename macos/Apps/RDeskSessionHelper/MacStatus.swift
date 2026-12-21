import Carbon
import CoreGraphics
import RDProto

/// What the viewer is told about the Mac (AgentStatus on the control channel).
enum MacStatus {
  static func current(permissionsMissing: [Rdesk_V1_Permission]) -> Rdesk_V1_AgentStatus {
    var status = Rdesk_V1_AgentStatus()
    status.screenLocked = screenLocked
    status.displayAsleep = CGDisplayIsAsleep(CGMainDisplayID()) != 0
    status.permissionsMissing = permissionsMissing
    // A password field or the login window has Secure Event Input on: typed keys may not arrive.
    status.secureInput = IsSecureEventInputEnabled()
    return status
  }

  /// The login window covers the screen (also after the screen saver asked for the password).
  static var screenLocked: Bool {
    guard let session = CGSessionCopyCurrentDictionary() as? [String: Any] else { return false }
    return (session["CGSSessionScreenIsLocked"] as? Bool) ?? false
  }
}
