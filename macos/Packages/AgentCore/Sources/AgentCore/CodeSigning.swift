import Foundation
import Security

/// Code-signing requirements for the XPC link between RDesk.app and the helper: each side accepts only the
/// other one, signed by the same team.
public enum CodeSigning {
  /// The team of the running process, nil for an ad hoc signature.
  public static func ownTeamID() -> String? {
    var code: SecCode?
    guard SecCodeCopySelf([], &code) == errSecSuccess, let code else { return nil }
    var staticCode: SecStaticCode?
    guard SecCodeCopyStaticCode(code, [], &staticCode) == errSecSuccess, let staticCode else { return nil }
    var info: CFDictionary?
    let flags = SecCSFlags(rawValue: kSecCSSigningInformation)
    guard SecCodeCopySigningInformation(staticCode, flags, &info) == errSecSuccess,
      let dict = info as? [String: Any]
    else { return nil }
    return dict[kSecCodeInfoTeamIdentifier as String] as? String
  }

  /// The requirement a peer must meet, for `NSXPCConnection.setCodeSigningRequirement`.
  ///
  /// - Parameters:
  ///   - identifier: the peer's code-signing identifier (its bundle identifier).
  ///   - teamID: this process's team; the peer must have the same one.
  ///   - allowAdHoc: Debug builds only. Without a team, an identifier alone is all there is to check, and anyone
  ///     can sign code with any identifier; Release builds therefore refuse to talk at all.
  /// - Returns: nil when no connection may be accepted.
  public static func peerRequirement(identifier: String, teamID: String?, allowAdHoc: Bool) -> String? {
    if let teamID, isPlainToken(teamID) {
      return "anchor apple generic and identifier \"\(identifier)\" and certificate leaf[subject.OU] = \"\(teamID)\""
    }
    return allowAdHoc ? "identifier \"\(identifier)\"" : nil
  }

  private static func isPlainToken(_ text: String) -> Bool {
    !text.isEmpty && text.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber) }
  }
}
