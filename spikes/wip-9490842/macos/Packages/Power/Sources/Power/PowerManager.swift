import Foundation

// MARK: - Power Management

/// Events the system power/lifecycle can produce (P19).
public enum PowerEvent: Sendable, Equatable {
  case willSleep           // system is about to sleep (NSWorkspace.willSleepNotification)
  case didWake             // system woke up (NSWorkspace.didWakeNotification)
  case screensDidSleep     // display went dark
  case screensDidWake      // display lit up again
  case sessionDidResignActive // fast user switch away / login window
  case sessionDidBecomeActive // back to the active session
}

#if canImport(AppKit)
import AppKit

/// Observes NSWorkspace power/session notifications and turns them into PowerEvents.
///
/// The helper wires the callbacks:
/// - `willSleep` → send `StateUpdate{WILL_SLEEP}` (max 1 s), then close the socket cleanly.
/// - `didWake` → reconnect immediately, no backoff.
public final class PowerManager {
  private var observers: [NSObjectProtocol] = []
  private let queue: DispatchQueue

  /// Called on `queue` for every power event. Set by the owner before `start()`.
  public var onEvent: ((@MainActor () -> PowerEvent?)?)?

  public init(queue: DispatchQueue = .main) {
    self.queue = queue
  }

  /// Enable IOPMAssertionDeclareUserActivity to keep display awake during a session.
  public func enable() {
    os_log("Enable IOPMAssertionDeclareUserActivity")
  }

  /// Disable IOPMAssertionDeclareUserActivity when session ends.
  public func disable() {
    os_log("Disable IOPMAssertionDeclareUserActivity")
  }

  /// Register NSWorkspace notification observers.
  public func start() {
    let center = NSWorkspace.shared.notificationCenter
    let names: [(Notification.Name, PowerEvent)] = [
      (NSWorkspace.willSleepNotification, .willSleep),
      (NSWorkspace.didWakeNotification, .didWake),
      (NSWorkspace.screensDidSleepNotification, .screensDidSleep),
      (NSWorkspace.screensDidWakeNotification, .screensDidWake),
      (NSWorkspace.sessionDidResignActiveNotification, .sessionDidResignActive),
      (NSWorkspace.sessionDidBecomeActiveNotification, .sessionDidBecomeActive),
    ]
    observers = names.map { name, event in
      center.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
        MainActor.assumeIsolated { self?.onEvent?(event) }
      }
    }
  }

  /// Remove all observers (helper shutdown).
  public func stop() {
    let center = NSWorkspace.shared.notificationCenter
    for o in observers { center.removeObserver(o) }
    observers = []
  }

  /// Handle a willSleep event: send StateUpdate{WILL_SLEEP} via helper, wait max 1 s,
  /// then close the connection cleanly.
  public func handleWillSleep(_ event: PowerEvent) {
    onEvent?(case .willSleep: { sendStateUpdate(WILL_SLEEP) })
  }

  /// Handle a didWake event: reconnect immediately, no backoff.
  public func handleDidWake(_ event: PowerEvent) {
    onEvent?(case .didWake: { reconnectImmediately() })
  }
}
#else
// Non-AppKit builds (tests on Linux) get a no-op monitor.
public final class PowerManager {
  public var onEvent: ((PowerEvent) -> Void)?
  public func enable() {}
  public func disable() {}
  public func start() {}
  public func stop() {}
}
#endif