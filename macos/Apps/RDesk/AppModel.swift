import AgentCore
import AppKit
import Foundation
import Observation
import ServiceManagement
import os

/// The app's settings, kept in its UserDefaults.
@MainActor
@Observable
final class AppSettings {
  private let defaults = UserDefaults.standard

  var openWindowAtStartup: Bool { didSet { defaults.set(openWindowAtStartup, forKey: Keys.openWindow) } }
  var notifyOnSession: Bool { didSet { defaults.set(notifyOnSession, forKey: Keys.notify) } }
  var keepAwake: Bool { didSet { defaults.set(keepAwake, forKey: Keys.keepAwake) } }
  var serverURL: String { didSet { defaults.set(serverURL, forKey: Keys.server) } }

  private enum Keys {
    static let openWindow = "openWindowAtStartup"
    static let notify = "notifyOnSession"
    static let keepAwake = "keepAwake"
    static let server = "serverURL"
  }

  /// The server address set at build time (RDESK_SERVER_URL in the xcconfig files).
  static var defaultServerURL: String {
    (Bundle.main.object(forInfoDictionaryKey: "RDeskServerURL") as? String)?
      .trimmingCharacters(in: .whitespaces) ?? ""
  }

  init() {
    defaults.register(defaults: [
      Keys.openWindow: true, Keys.notify: true, Keys.keepAwake: true, Keys.server: Self.defaultServerURL,
    ])
    openWindowAtStartup = defaults.bool(forKey: Keys.openWindow)
    notifyOnSession = defaults.bool(forKey: Keys.notify)
    keepAwake = defaults.bool(forKey: Keys.keepAwake)
    serverURL = defaults.string(forKey: Keys.server) ?? ""
  }
}

@MainActor
@Observable
final class AppModel {
  #if DEBUG
    static let allowInsecureLocalhost = true
  #else
    static let allowInsecureLocalhost = false
  #endif

  let settings = AppSettings()
  /// nil until the helper answered once.
  private(set) var state: HelperState?
  private(set) var helperAvailable = false
  private(set) var agentStatus: SMAppService.Status = .notRegistered
  private(set) var launchAtLogin = false
  var lastError: String?

  @ObservationIgnored private let client = HelperClient()
  @ObservationIgnored private let notifier = Notifier()
  @ObservationIgnored private let log = Logger(subsystem: "io.github.quocthinhlk.rdesk", category: "app")
  @ObservationIgnored private var started = false
  @ObservationIgnored private var reconnectTask: Task<Void, Never>?
  @ObservationIgnored private var registrationRepaired = false

  private static let agent = SMAppService.agent(plistName: HelperService.plistName)
  private static let launchAtLoginConfigured = "launchAtLoginConfigured"

  var isEnrolled: Bool { state?.enrollment != nil }

  /// Opening the window at startup: when the setting says so, and always while the Mac is not enrolled.
  var shouldOpenWindowAtStartup: Bool { settings.openWindowAtStartup || !isEnrolled }

  func start() async {
    guard !started else { return }
    started = true
    client.onEvent = { [weak self] event in self?.handle(event) }
    client.onDisconnect = { [weak self] in self?.helperWentAway() }
    registerAgent()
    watchForUnansweredCall()
    configureLaunchAtLoginOnFirstRun()
    if settings.notifyOnSession { await notifier.requestAuthorization() }
    await refresh()
    if let state, state.keepAwake != settings.keepAwake { await setKeepAwake(settings.keepAwake) }
  }

  // MARK: - Helper

  private func registerAgent() {
    let agent = Self.agent
    if agent.status != .enabled {
      do {
        try agent.register()
      } catch {
        log.error("could not register the helper: \(String(describing: error), privacy: .public)")
      }
    }
    agentStatus = agent.status
  }

  /// While launchd keeps failing to start the helper, XPC calls neither return nor fail, so `refresh` would
  /// wait forever. Unregistering fails the pending call, and `refresh` then tries again.
  private func watchForUnansweredCall() {
    Task { [weak self] in
      try? await Task.sleep(for: .seconds(5))
      guard let self, !self.helperAvailable else { return }
      await self.repairRegistration()
    }
  }

  /// macOS can keep a registration of an earlier copy of RDesk (moved, rebuilt or signed differently): the
  /// status is .enabled, yet launchd cannot start the helper. Registering again fixes it; once per launch.
  private func repairRegistration() async {
    guard !registrationRepaired, Self.agent.status == .enabled else { return }
    registrationRepaired = true
    log.notice("the helper did not answer; registering it again")
    do {
      try Self.agent.unregisterNow()
      // launchd removes the old job asynchronously; registering at once can fail.
      try await Task.sleep(for: .seconds(1))
    } catch {
      log.error("could not unregister the helper: \(String(describing: error), privacy: .public)")
    }
    registerAgent()
  }

  func openLoginItemsSettings() {
    SMAppService.openSystemSettingsLoginItems()
  }

  func refresh() async {
    agentStatus = Self.agent.status
    do {
      state = try await client.state()
      helperAvailable = true
    } catch {
      helperAvailable = false
      await repairRegistration()
      scheduleReconnect()
    }
  }

  private func helperWentAway() {
    helperAvailable = false
    scheduleReconnect()
  }

  private func scheduleReconnect() {
    guard reconnectTask == nil else { return }
    reconnectTask = Task { [weak self] in
      try? await Task.sleep(for: .seconds(2))
      self?.reconnectTask = nil
      await self?.refresh()
    }
  }

  private func handle(_ event: HelperEvent) {
    switch event {
    case .state(let new):
      state = new
      helperAvailable = true
    case .sessionDeclined(let viewer):
      if settings.notifyOnSession {
        notifier.post(title: Strings.Notify.sessionTitle, body: Strings.Notify.sessionDeclined(viewer))
      }
    case .sessionStarted(let viewer):
      if settings.notifyOnSession {
        notifier.post(title: Strings.Notify.startedTitle, body: Strings.Notify.started(viewer))
      }
    case .sessionEnded(let cause):
      // The person at the Mac knows when they ended it themselves.
      if settings.notifyOnSession, cause != .endedOnMac {
        notifier.post(title: Strings.Notify.endedTitle, body: Strings.Notify.ended(cause))
      }
    case .revoked:
      notifier.post(title: Strings.Notify.revokedTitle, body: Strings.Notify.revokedBody)
    }
  }

  private func perform(_ body: () async throws -> HelperState) async -> Bool {
    do {
      state = try await body()
      lastError = nil
      return true
    } catch {
      lastError = Strings.message(for: error)
      return false
    }
  }

  // MARK: - Enrollment

  func validatedServerURL(_ text: String) -> String? {
    (try? ServerEndpoint(text, allowInsecureLocalhost: Self.allowInsecureLocalhost))?.description
  }

  func preview(token: String) async -> EnrollmentPreview? {
    guard let server = validatedServerURL(settings.serverURL) else {
      lastError = Strings.Errors.serverURLInvalid
      return nil
    }
    do {
      let preview = try await client.call(EnrollmentPreview.self) {
        $0.previewToken(token, serverURL: server, reply: $1)
      }
      lastError = nil
      return preview
    } catch {
      lastError = Strings.message(for: error)
      return nil
    }
  }

  func enroll(token: String, deviceName: String) async -> Bool {
    guard let server = validatedServerURL(settings.serverURL) else {
      lastError = Strings.Errors.serverURLInvalid
      return false
    }
    return await perform {
      try await client.call(HelperState.self) {
        $0.enroll(token: token, serverURL: server, deviceName: deviceName, reply: $1)
      }
    }
  }

  @discardableResult
  func unenroll() async -> Bool {
    await perform { try await client.call(HelperState.self) { $0.unenroll(reply: $1) } }
  }

  /// Ends the running session at once (CLAUDE.md §7.9).
  func endSession() async {
    _ = await perform { try await client.call(HelperState.self) { $0.endSession(reply: $1) } }
  }

  func reconnect() async {
    _ = await perform { try await client.call(HelperState.self) { $0.reconnect(reply: $1) } }
  }

  func requestPermission(_ kind: PermissionKind) async {
    _ = await perform {
      try await client.call(HelperState.self) { $0.requestPermission(kind.rawValue, reply: $1) }
    }
  }

  // MARK: - Settings

  func setKeepAwake(_ on: Bool) async {
    settings.keepAwake = on
    _ = await perform { try await client.call(HelperState.self) { $0.setKeepAwake(on, reply: $1) } }
  }

  func setNotify(_ on: Bool) async {
    settings.notifyOnSession = on
    if on { await notifier.requestAuthorization() }
  }

  private func configureLaunchAtLoginOnFirstRun() {
    let defaults = UserDefaults.standard
    if !defaults.bool(forKey: Self.launchAtLoginConfigured) {
      defaults.set(true, forKey: Self.launchAtLoginConfigured)
      try? SMAppService.mainApp.register()
    }
    launchAtLogin = SMAppService.mainApp.status == .enabled
  }

  /// On: RDesk opens at login and starts the helper. Off: nothing runs until the user opens RDesk.
  func setLaunchAtLogin(_ on: Bool) {
    do {
      if on {
        try SMAppService.mainApp.register()
      } else {
        try SMAppService.mainApp.unregister()
      }
      lastError = nil
    } catch {
      lastError = Strings.Errors.loginItem
      log.error("login item: \(String(describing: error), privacy: .public)")
    }
    launchAtLogin = SMAppService.mainApp.status == .enabled
  }

  /// Quitting RDesk also stops the helper: the Mac is not reachable until RDesk runs again.
  /// Called by `AppDelegate` on every way out (menu, Cmd-Q, log out).
  func stopHelper() async {
    guard helperAvailable else { return }
    _ = try? await client.call(HelperState.self) { $0.shutdown(reply: $1) }
  }
}

extension SMAppService {
  /// The synchronous `unregister()`; an async caller would otherwise get the async overload, which sends the
  /// non-Sendable service off the main actor.
  fileprivate func unregisterNow() throws { try unregister() }
}
