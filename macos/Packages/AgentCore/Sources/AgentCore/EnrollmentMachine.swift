import Foundation

/// Enrollment state machine: unenrolled → previewing → awaitingConsent → enrolling → enrolled | failed.
public actor EnrollmentMachine {
  public enum State: Equatable, Sendable {
    case unenrolled
    case previewing
    case awaitingConsent
    case enrolling
    case enrolled
    case failed(String)
  }

  public enum Event: Sendable {
    case previewRequested(String)        // enrollment token
    case previewRejected(String)          // message
    case consentConfirmed(String, String) // account masked, org name
    case enrollConfirmed()
    case enrollFailed(String)
  }

  public struct PreviewInfo: Sendable {
    public let accountMasked: String
    public let orgName: String
    public let expiresAt: Date?
  }

  private(set) public var state: State = .unenrolled
  private var preview: PreviewInfo?
  public private(set) var lastError: String?

  public init() {}

  public func handle(_ event: Event) async {
    switch (state, event) {
    case (.unenrolled, .previewRequested(let token)):
      state = .previewing
      await self.setPreview(token)
    case (.previewing, .previewRejected(let message)):
      state = .unenrolled
      lastError = message
    case (.previewing, .consentConfirmed(let account, let org)):
      let info = PreviewInfo(accountMasked: account, orgName: org, expiresAt: nil)
      preview = info
      state = .awaitingConsent
    case (.awaitingConsent, .enrollConfirmed()):
      state = .enrolling
    case (.enrolling, .enrollFailed(let message)):
      state = .failed(message)
    case (.enrolling, .enrollConfirmed()):
      state = .enrolled
      lastError = nil
    default:
      break
    }
  }

  private func setPreview(_ token: String) async {
    // POST /v1/agent/enroll/preview with the token. The preview does not consume the token.
    guard await previewPreview(token) else {
      state = .unenrolled
      return
    }
  }

  private func previewPreview(_ token: String) async -> Bool {
    // Placeholder for the server call; replaced by the real client in the app layer.
    return token.hasPrefix("rdt_")
  }
}
