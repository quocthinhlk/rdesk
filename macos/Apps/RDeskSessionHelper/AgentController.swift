import AgentCore
import Clipboard
import DeviceIdentity
import Foundation
import Input
import Media
import Power
import RDProto
import Transport
import os

/// What the helper keeps between runs. The private key is in the Keychain, never here.
struct StoredState: Codable, Equatable {
  var enrollment: EnrollmentRecord?
  var keepAwake = true
  var lastRevokedAt: Date?
}

/// The helper's state file: ~/Library/Application Support/RDesk/helper-state.json, readable by the user only.
struct StateFile {
  let url: URL

  static var standard: StateFile {
    let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    return StateFile(url: base.appendingPathComponent("RDesk/helper-state.json"))
  }

  func load() -> StoredState {
    guard let data = try? Data(contentsOf: url) else { return StoredState() }
    return (try? XPCCodec.decode(StoredState.self, from: data)) ?? StoredState()
  }

  func save(_ state: StoredState) throws {
    try FileManager.default.createDirectory(
      at: url.deletingLastPathComponent(), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    try XPCCodec.encode(state).write(to: url, options: [.atomic])
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
  }
}

/// An app connected over XPC, to receive events.
final class ClientLink: @unchecked Sendable {
  let connection: NSXPCConnection
  init(_ connection: NSXPCConnection) { self.connection = connection }

  func send(_ event: HelperEvent) {
    let proxy = connection.remoteObjectProxyWithErrorHandler { _ in }
    (proxy as? AppXPC)?.helperEvent(XPCCodec.encode(event))
  }
}

/// Owns the enrollment, the device key, the connection to the server and the power settings.
actor AgentController {
  #if DEBUG
    static let allowInsecureLocalhost = true
  #else
    static let allowInsecureLocalhost = false
  #endif
  static let permissionPollSeconds: Double = 3

  private let log = Logger(subsystem: "io.github.quocthinhlk.rdesk", category: "helper")
  private let keys = DeviceKeyStore()
  private let file = StateFile.standard
  private let http = URLSessionHTTPTransport()
  private let version = AgentVersion(info: Bundle.main.infoDictionary)
  private let preventer = SleepPreventer()
  private let permissions = PermissionChecker()

  private var stored = StoredState()
  private var connection: AgentConnection?
  private var connectionStatus: ConnectionStatus = .idle
  private var permissionsMissing: [PermissionKind] = []
  private var statusPump: Task<Void, Never>?
  private var clients: [ObjectIdentifier: ClientLink] = [:]
  private var power: PowerMonitor?
  private var permissionTask: Task<Void, Never>?
  private var sessions: SessionCoordinator?
  private var sessionPump: Task<Void, Never>?
  private var activeSession: ActiveSessionInfo?

  var state: HelperState {
    HelperState(
      enrollment: stored.enrollment, connection: connectionStatus, permissionsMissing: permissionsMissing,
      keepAwake: stored.keepAwake, helperVersion: version.description, lastRevokedAt: stored.lastRevokedAt,
      activeSession: activeSession)
  }

  // MARK: - Lifecycle

  func boot() {
    stored = file.load()
    preventer.setEnabled(stored.keepAwake)
    permissionsMissing = permissions.missing()
    let monitor = PowerMonitor { [weak self] event in await self?.power(event) }
    if !monitor.start() { log.error("could not register for sleep and wake notifications") }
    power = monitor
    permissionTask = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(Self.permissionPollSeconds))
        await self?.refreshPermissions()
      }
    }
    makeSessions()
    log.info("helper \(self.version.description, privacy: .public) started")
    startConnection()
  }

  func shutdown() async {
    permissionTask?.cancel()
    power?.stop()
    await sessions?.disconnectLocally()
    await connection?.stop()
    preventer.setEnabled(false)
    log.info("helper stopping")
  }

  // MARK: - Clients

  func addClient(_ link: ClientLink) {
    clients[ObjectIdentifier(link)] = link
  }

  func removeClient(_ link: ClientLink) {
    clients[ObjectIdentifier(link)] = nil
  }

  private func broadcast(_ event: HelperEvent) {
    for link in clients.values { link.send(event) }
  }

  private func publishState() {
    broadcast(.state(state))
  }

  // MARK: - Enrollment

  private func endpoint(_ serverURL: String) throws -> ServerEndpoint {
    do {
      return try ServerEndpoint(serverURL, allowInsecureLocalhost: Self.allowInsecureLocalhost)
    } catch {
      throw HelperError(.serverURLInvalid)
    }
  }

  func preview(token: String, serverURL: String) async throws -> EnrollmentPreview {
    let client = EnrollmentClient(endpoint: try endpoint(serverURL), http: http)
    do {
      return try await client.preview(token: token.trimmingCharacters(in: .whitespacesAndNewlines))
    } catch {
      throw Self.helperError(error)
    }
  }

  func enroll(token rawToken: String, serverURL: String, deviceName: String) async throws -> HelperState {
    guard stored.enrollment == nil else { throw HelperError(.alreadyEnrolled) }
    let token = rawToken.trimmingCharacters(in: .whitespacesAndNewlines)
    let endpoint = try endpoint(serverURL)
    let client = EnrollmentClient(endpoint: endpoint, http: http)
    let preview: EnrollmentPreview
    do {
      preview = try await client.preview(token: token)
    } catch {
      throw Self.helperError(error)
    }
    // A new key for every enrollment (ADR-0016).
    let key: DeviceKey
    do {
      key = try keys.create()
    } catch {
      log.error("could not create the device key: \(String(describing: error), privacy: .public)")
      throw HelperError(.keyUnavailable)
    }
    let result: EnrollmentResult
    do {
      result = try await client.enroll(
        EnrollmentRequest(
          token: token, publicKeySPKI: key.publicKeySPKI, deviceName: String(deviceName.prefix(64)),
          osVersion: Self.osVersion, agentVersion: version.description))
    } catch {
      try? keys.delete()
      throw Self.helperError(error)
    }
    stored.enrollment = EnrollmentRecord(
      deviceID: result.deviceID, serverURL: endpoint.description, orgName: preview.orgName,
      accountMasked: preview.accountMasked, accessExpiresAt: preview.expiresAt, status: result.status,
      enrolledAt: Date(), keyKind: key.kind)
    stored.lastRevokedAt = nil
    try? file.save(stored)
    log.info(
      "enrolled device \(result.deviceID.uuidString, privacy: .public) with a \(key.kind.rawValue, privacy: .public) key"
    )
    startConnection()
    publishState()
    return state
  }

  /// Forgets the device on this Mac. The server keeps the device until the token is revoked on the web.
  func unenroll() async -> HelperState {
    await sessions?.disconnectLocally()
    await connection?.stop()
    connection = nil
    statusPump?.cancel()
    try? keys.delete()
    stored.enrollment = nil
    try? file.save(stored)
    connectionStatus = .idle
    log.info("unenrolled on this Mac")
    publishState()
    return state
  }

  // MARK: - Settings and actions

  func setKeepAwake(_ on: Bool) -> HelperState {
    stored.keepAwake = on
    preventer.setEnabled(on)
    try? file.save(stored)
    publishState()
    return state
  }

  func reconnect() async -> HelperState {
    if let connection {
      await connection.reconnectNow()
    } else {
      startConnection()
    }
    return state
  }

  func requestPermission(_ kind: PermissionKind) async -> HelperState {
    permissions.request(kind)
    await refreshPermissions()
    return state
  }

  private func refreshPermissions() async {
    let missing = permissions.missing()
    guard missing != permissionsMissing else { return }
    permissionsMissing = missing
    await connection?.setPermissionsMissing(missing.map(\.wire))
    publishState()
  }

  private func power(_ event: PowerEvent) async {
    switch event {
    case .willSleep: await connection?.willSleep()
    case .didWake: await connection?.didWake()
    }
  }

  // MARK: - Connection

  private func startConnection() {
    guard connection == nil, let record = stored.enrollment else { return }
    let key: DeviceKey
    do {
      guard let loaded = try keys.load() else {
        log.error("the device key is missing; the Mac must be enrolled again")
        stored.enrollment = nil
        try? file.save(stored)
        return
      }
      key = loaded
    } catch {
      log.error("could not read the device key: \(String(describing: error), privacy: .public)")
      return
    }
    guard let endpoint = try? self.endpoint(record.serverURL) else {
      log.error("stored server address is not valid in this build")
      return
    }
    // The handler is synchronous; a stream keeps the status changes in order.
    let (statuses, continuation) = AsyncStream.makeStream(of: ConnectionStatus.self)
    let log = self.log
    guard let sessions else { return }
    var handlers = sessions.handlers(
      status: { continuation.yield($0) }, log: { message in log.info("\(message, privacy: .public)") })
    let decide = handlers.sessionRequest
    handlers.sessionRequest = { [weak self] request in
      let reason = await decide(request)
      if reason != nil { await self?.sessionDeclined(request) }
      return reason
    }
    let connection = AgentConnection(
      endpoint: endpoint, identity: AgentIdentity(deviceID: record.deviceID, signer: key),
      info: AgentInfo(agentVersion: version.description, osVersion: Self.osVersion),
      dialer: URLSessionWebSocketDialer(), handlers: handlers)
    self.connection = connection
    Task { await sessions.bind(send: { [weak connection] payload in await connection?.sendSession(payload) ?? false }) }
    statusPump = Task { [weak self] in
      for await status in statuses { await self?.connectionChanged(status) }
    }
    let missing = permissionsMissing.map(\.wire)
    Task {
      await connection.setPermissionsMissing(missing)
      await connection.start()
    }
  }

  private func connectionChanged(_ status: ConnectionStatus) async {
    connectionStatus = status
    switch status {
    case .revoked:
      log.notice("device revoked or its access expired; deleting the key")
      await sessions?.disconnectLocally()
      await connection?.stop()
      connection = nil
      statusPump?.cancel()
      try? keys.delete()
      stored.enrollment = nil
      stored.lastRevokedAt = Date()
      try? file.save(stored)
      broadcast(.revoked)
    case .online:
      if stored.enrollment?.status == .pending, let record = stored.enrollment {
        // Approved by an administrator since the enrollment.
        stored.enrollment = EnrollmentRecord(
          deviceID: record.deviceID, serverURL: record.serverURL, orgName: record.orgName,
          accountMasked: record.accountMasked, accessExpiresAt: record.accessExpiresAt, status: .active,
          enrolledAt: record.enrolledAt, keyKind: record.keyKind)
        try? file.save(stored)
      }
    default:
      break
    }
    publishState()
  }

  // MARK: - Sessions

  private func makeSessions() {
    let (events, continuation) = AsyncStream.makeStream(of: SessionEvent.self)
    let log = self.log
    let checker = permissions
    sessions = SessionCoordinator(
      factory: ScreenSessionMediaFactory(log: { message in log.info("\(message, privacy: .public)") }),
      input: MacInputInjector(),
      clipboard: MacClipboard(),
      permissionsMissing: { checker.missing().map(\.wire) },
      agentStatus: { MacStatus.current(permissionsMissing: checker.missing().map(\.wire)) },
      onEvent: { continuation.yield($0) },
      log: { message in log.info("\(message, privacy: .public)") })
    sessionPump = Task { [weak self] in
      for await event in events { await self?.sessionChanged(event) }
    }
  }

  private func sessionDeclined(_ request: SessionRequestInfo) {
    log.notice("declined a session request: a permission is missing")
    broadcast(.sessionDeclined(viewerUserAgent: request.viewerUserAgent))
  }

  private func sessionChanged(_ event: SessionEvent) {
    switch event {
    case .started(let id, let viewer):
      activeSession = ActiveSessionInfo(sessionID: id, viewerUserAgent: viewer, startedAt: Date())
      broadcast(.sessionStarted(viewerUserAgent: viewer))
    case .connected(let id, let type):
      guard activeSession?.sessionID == id else { return }
      activeSession?.connection = SessionConnection(type)
    case .ended(let id, let reason):
      guard activeSession?.sessionID == id else { return }
      activeSession = nil
      broadcast(.sessionEnded(cause: SessionEndCause(reason)))
    }
    publishState()
  }

  /// The person at the Mac ends the session (CLAUDE.md §7.9).
  func endSession() async -> HelperState {
    await sessions?.disconnectLocally()
    return state
  }

  // MARK: - Helpers

  static var osVersion: String {
    let v = ProcessInfo.processInfo.operatingSystemVersion
    return "\(v.majorVersion).\(v.minorVersion).\(v.patchVersion)"
  }

  static func helperError(_ error: Error) -> HelperError {
    switch error {
    case let error as HelperError: return error
    case EnrollmentError.tokenInvalid: return HelperError(.tokenInvalid)
    case EnrollmentError.rateLimited: return HelperError(.rateLimited)
    case EnrollmentError.rejected: return HelperError(.rejected)
    case EnrollmentError.server, EnrollmentError.malformedResponse: return HelperError(.server)
    case is URLError: return HelperError(.network)
    default: return HelperError(.internalError)
    }
  }
}

extension PermissionKind {
  var wire: Rdesk_V1_Permission {
    switch self {
    case .screenRecording: return .screenRecording
    case .accessibility: return .accessibility
    }
  }
}
