import Foundation

/// Connection state machine: disconnected → connecting → authenticating → online → backoff.
/// revoked: delete the credential and return to unenrolled.
public actor ConnectionMachine {
  public enum State: Equatable, Sendable {
    case disconnected
    case connecting
    case authenticating
    case online
    case backoff(Double)
    case revoked
    case unenrolled
  }

  public enum Event: Sendable {
    case connectRequested
    case socketOpened
    case helloSent
    case authChallengeReceived
    case authOkReceived(Double) // heartbeat interval seconds
    case closed(code: Int, reason: String)
    case backoff(attempt: Int)
    case networkChanged
    case revoked
    case unenroll
  }

  private(set) public var state: State = .disconnected
  public private(set) var heartbeatIntervalS: Double = 20.0
  public private(set) var closeCode: Int?

  public init() {}

  public func handle(_ event: Event) async {
    switch (state, event) {
    case (.disconnected, .connectRequested):
      state = .connecting
    case (.connecting, .socketOpened):
      state = .connecting
    case (.connecting, .helloSent):
      state = .authenticating
    case (.authenticating, .authChallengeReceived):
      state = .authenticating
    case (.authenticating, .authOkReceived(let interval)):
      heartbeatIntervalS = interval > 0 ? interval : 20.0
      state = .online
      closeCode = nil
    case (.online, .closed(let code, _)):
      closeCode = code
      state = .backoff(0)
    case (.connecting, .closed(let code, _)):
      closeCode = code
      state = .backoff(0)
    case (.authenticating, .closed(let code, _)):
      closeCode = code
      state = .backoff(0)
    case (.backoff(_), .networkChanged):
      state = .connecting
    case (.revoked, _):
      state = .revoked
    case (_, .revoked):
      state = .revoked
    case (_, .unenroll):
      state = .unenrolled
      closeCode = nil
    case (.backoff(let attempt), .backoff(let newAttempt)):
      state = .backoff(Double(min(newAttempt, 60)))
    default:
      break
    }
  }
}