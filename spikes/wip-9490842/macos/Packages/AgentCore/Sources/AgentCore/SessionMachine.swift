import Foundation

/// Session state machine: idle → requested → negotiating → active → ending.
public actor SessionMachine {
  public enum State: Equatable, Sendable {
    case idle
    case requested
    case negotiating
    case active
    case ending
  }

  public struct RequestInfo: Sendable {
    public let sessionId: String
    public let iceServers: [String]
    public let viewerUserAgent: String
    public let requestedPreset: String
  }

  public enum Event: Sendable {
    case requested(RequestInfo)
    case negotiated
    case rejected(String)   // e.g. remote access paused by user
    case ended
    case timeout
  }

  private(set) public var state: State = .idle
  public private(set) var request: RequestInfo?

  public init() {}

  public func handle(_ event: Event) async {
    switch (state, event) {
    case (.idle, .requested(let info)):
      request = info
      state = .requested
    case (.requested, .negotiated):
      state = .negotiating
    case (.negotiating, .negotiated):
      state = .active
    case (.active, .ended), (.active, .timeout):
      state = .ending
    case (.active, .rejected(let reason)):
      state = .ending
    case (.active, .requested(let info)):
      // New session request while active (e.g. takeover)
      request = info
      state = .active
    case (.ending, .ended):
      state = .idle
      request = nil
    default:
      break
    }
  }
}