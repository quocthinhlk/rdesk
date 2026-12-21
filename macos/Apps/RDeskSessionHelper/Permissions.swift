import AgentCore
import ApplicationServices
import CoreGraphics

/// Screen Recording and Accessibility, as macOS grants them to this helper (ADR-0014).
/// Capture and input use them from stage 3; the server already shows what is missing.
struct PermissionChecker: Sendable {
  func missing() -> [PermissionKind] {
    var missing: [PermissionKind] = []
    if !CGPreflightScreenCaptureAccess() { missing.append(.screenRecording) }
    if !AXIsProcessTrusted() { missing.append(.accessibility) }
    return missing
  }

  /// Shows the system prompt, or adds the helper to the list in System Settings.
  func request(_ kind: PermissionKind) {
    switch kind {
    case .screenRecording:
      _ = CGRequestScreenCaptureAccess()
    case .accessibility:
      let options = ["AXTrustedCheckOptionPrompt": true] as CFDictionary
      _ = AXIsProcessTrustedWithOptions(options)
    }
  }
}
