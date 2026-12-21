import Foundation
import IOKit
import IOKit.pwr_mgt

/// Keeps the Mac from idle sleep while enabled. The display may still sleep and the screen may lock;
/// closing a laptop's lid or choosing Sleep still sleeps the Mac (docs/ops/power.md).
public final class SleepPreventer: @unchecked Sendable {
  private let lock = NSLock()
  private var assertion: IOPMAssertionID = 0
  private var held = false
  private let reason: String

  public init(reason: String = "RDesk keeps this Mac reachable for remote control") {
    self.reason = reason
  }

  deinit { setEnabled(false) }

  public var isEnabled: Bool { lock.withLock { held } }

  /// Returns whether the Mac is now kept awake (false if macOS refused the assertion).
  @discardableResult
  public func setEnabled(_ on: Bool) -> Bool {
    lock.withLock {
      if on, !held {
        var id: IOPMAssertionID = 0
        let result = IOPMAssertionCreateWithName(
          kIOPMAssertionTypePreventUserIdleSystemSleep as CFString, IOPMAssertionLevel(kIOPMAssertionLevelOn),
          reason as CFString, &id)
        if result == kIOReturnSuccess {
          assertion = id
          held = true
        }
      } else if !on, held {
        IOPMAssertionRelease(assertion)
        held = false
      }
      return held
    }
  }
}

public enum PowerEvent: Sendable, Equatable {
  case willSleep
  case didWake
}

/// Delivers system sleep and wake through IORegisterForSystemPower.
///
/// macOS waits for the answer to "will sleep" (at most 30 s): `handler` runs first, and the sleep is
/// acknowledged when it returns, so the agent can tell the server before the network goes down.
public final class PowerMonitor: @unchecked Sendable {
  public typealias Handler = @Sendable (PowerEvent) async -> Void

  private let handler: Handler
  private let queue = DispatchQueue(label: "rdesk.power")
  private var rootPort: io_connect_t = 0
  private var notifier: io_object_t = 0
  private var port: IONotificationPortRef?

  /// How long the handler may take before the sleep is acknowledged anyway.
  public static let acknowledgeAfter: Double = 5

  public init(handler: @escaping Handler) {
    self.handler = handler
  }

  deinit { stop() }

  /// Returns false when IOKit refused the registration.
  @discardableResult
  public func start() -> Bool {
    guard rootPort == 0 else { return true }
    let context = Unmanaged.passUnretained(self).toOpaque()
    rootPort = IORegisterForSystemPower(context, &port, powerCallback, &notifier)
    guard rootPort != 0, let port else { return false }
    IONotificationPortSetDispatchQueue(port, queue)
    return true
  }

  public func stop() {
    guard rootPort != 0 else { return }
    IODeregisterForSystemPower(&notifier)
    IOServiceClose(rootPort)
    if let port { IONotificationPortDestroy(port) }
    rootPort = 0
    port = nil
  }

  fileprivate func handle(message: UInt32, argument: Int) {
    switch message {
    case IOMessage.canSystemSleep:
      // Idle sleep may go ahead; the assertion of SleepPreventer is what prevents it.
      IOAllowPowerChange(rootPort, argument)
    case IOMessage.systemWillSleep:
      let root = rootPort
      let handler = self.handler
      let done = DispatchSemaphore(value: 0)
      Task {
        await handler(.willSleep)
        done.signal()
      }
      _ = done.wait(timeout: .now() + Self.acknowledgeAfter)
      IOAllowPowerChange(root, argument)
    case IOMessage.systemHasPoweredOn:
      let handler = self.handler
      Task { await handler(.didWake) }
    default:
      break
    }
  }
}

/// IOMessage.h builds these with `iokit_common_msg(…)`, a macro Swift does not import:
/// `sys_iokit` (0x38 << 26 = 0xE0000000) | `sub_iokit_common` (0) | the message.
enum IOMessage {
  static let canSystemSleep: UInt32 = 0xE000_0270
  static let systemWillSleep: UInt32 = 0xE000_0280
  static let systemHasPoweredOn: UInt32 = 0xE000_0300
}

private func powerCallback(
  context: UnsafeMutableRawPointer?, service: io_service_t, message: UInt32, argument: UnsafeMutableRawPointer?
) {
  guard let context else { return }
  let monitor = Unmanaged<PowerMonitor>.fromOpaque(context).takeUnretainedValue()
  monitor.handle(message: message, argument: Int(bitPattern: argument))
}
