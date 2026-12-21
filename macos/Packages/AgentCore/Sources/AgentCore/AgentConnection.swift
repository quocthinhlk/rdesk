import Foundation
import RDProto

/// What the agent's connection to the server is doing. Shown in the menu bar and sent to the app.
public enum ConnectionStatus: Sendable, Equatable, Codable {
  /// Not started, or stopped.
  case idle
  case connecting
  case online(deviceName: String)
  /// Disconnected; the next attempt starts at `retryAt`. `closeCode` is nil when the connection just broke.
  case waiting(retryAt: Date, closeCode: Int?)
  /// The server refused a device that an administrator has not approved yet (4403 without `Revoked`).
  case awaitingApproval(retryAt: Date)
  /// The Mac goes to sleep; reconnects when it wakes up.
  case asleep
  /// The device was revoked or its access expired (ADR-0016). The key must go; a new token is needed.
  case revoked
  /// Another connection with the same device took over (4409). No automatic reconnect.
  case replaced
}

/// The enrolled device: its ID and the key that answers challenges.
public struct AgentIdentity: Sendable {
  public let deviceID: UUID
  public let signer: any MessageSigner

  public init(deviceID: UUID, signer: any MessageSigner) {
    self.deviceID = deviceID
    self.signer = signer
  }
}

/// What `Hello` reports about the agent.
public struct AgentInfo: Sendable, Equatable {
  public let agentVersion: String
  public let osVersion: String

  public init(agentVersion: String, osVersion: String) {
    self.agentVersion = agentVersion
    self.osVersion = osVersion
  }
}

/// Callbacks of the connection. They run in the order frames arrive: keep them short.
public struct AgentHandlers: Sendable {
  public var status: @Sendable (ConnectionStatus) -> Void
  /// Decides on a session request: nil accepts, a reason declines.
  public var sessionRequest: @Sendable (SessionRequestInfo) async -> Rdesk_V1_SessionRejectReason?
  /// Called once SessionAccept went out; the offer may follow.
  public var sessionAccepted: @Sendable (SessionRequestInfo) async -> Void
  public var signal: @Sendable (Rdesk_V1_Signal) async -> Void
  public var sessionEnd: @Sendable (Rdesk_V1_SessionEnd) async -> Void
  /// Diagnostics without secrets: no token, nonce, signature or frame content.
  public var log: @Sendable (String) -> Void

  public init(
    status: @escaping @Sendable (ConnectionStatus) -> Void,
    sessionRequest: @escaping @Sendable (SessionRequestInfo) async -> Rdesk_V1_SessionRejectReason?,
    sessionAccepted: @escaping @Sendable (SessionRequestInfo) async -> Void = { _ in },
    signal: @escaping @Sendable (Rdesk_V1_Signal) async -> Void = { _ in },
    sessionEnd: @escaping @Sendable (Rdesk_V1_SessionEnd) async -> Void = { _ in },
    log: @escaping @Sendable (String) -> Void = { _ in }
  ) {
    self.status = status
    self.sessionRequest = sessionRequest
    self.sessionAccepted = sessionAccepted
    self.signal = signal
    self.sessionEnd = sessionEnd
    self.log = log
  }
}

/// What to do after a connection ends (docs/PROTOCOL.md §1.3).
public enum ReconnectPolicy: Sendable, Equatable {
  case retry
  case retryAfter(seconds: Double)
  case awaitingApproval(seconds: Double)
  case revoked
  case replaced

  public static let rateLimitedDelay: Double = 30
  public static let approvalDelay: Double = 60

  public static func after(closeCode: Int?, revokedFrame: Bool) -> ReconnectPolicy {
    if revokedFrame { return .revoked }
    switch closeCode {
    case 4403: return .awaitingApproval(seconds: approvalDelay)
    case 4409: return .replaced
    case 4429: return .retryAfter(seconds: rateLimitedDelay)
    default: return .retry
    }
  }
}

/// The agent's WebSocket to the server: authenticate, keep it alive, answer the server, reconnect with backoff.
public actor AgentConnection {
  public static let protocolVersion: UInt32 = 1
  /// How long a pong may take before the connection counts as broken.
  public static let pingTimeout: Double = 10

  private let endpoint: ServerEndpoint
  private let identity: AgentIdentity
  private let info: AgentInfo
  private let dialer: any WebSocketDialer
  private let sleeper: any Sleeper
  private let random: @Sendable () -> Double
  private let now: @Sendable () -> Date
  private let handlers: AgentHandlers

  public private(set) var status: ConnectionStatus = .idle
  private var permissionsMissing: [Rdesk_V1_Permission] = []
  private var runTask: Task<Void, Never>?
  private var waitTask: Task<Void, Never>?
  private var socket: (any WebSocket)?
  private var nextMessageID: UInt64 = 1
  private var asleep = false
  private var justWoke = false
  private var resetBackoff = false
  private var wakeSignal: CheckedContinuation<Void, Never>?

  public init(
    endpoint: ServerEndpoint, identity: AgentIdentity, info: AgentInfo, dialer: any WebSocketDialer,
    handlers: AgentHandlers, sleeper: any Sleeper = TaskSleeper(),
    random: @escaping @Sendable () -> Double = { Double.random(in: 0..<1) },
    now: @escaping @Sendable () -> Date = { Date() }
  ) {
    self.endpoint = endpoint
    self.identity = identity
    self.info = info
    self.dialer = dialer
    self.handlers = handlers
    self.sleeper = sleeper
    self.random = random
    self.now = now
  }

  /// Starts connecting; does nothing while already running.
  public func start() {
    guard runTask == nil else { return }
    runTask = Task { await self.run() }
  }

  /// Disconnects and stops reconnecting.
  public func stop() async {
    guard let task = runTask else { return }
    task.cancel()
    waitTask?.cancel()
    wakeSignal?.resume()
    wakeSignal = nil
    await socket?.close(code: 1000)
    await task.value
    runTask = nil
    setStatus(.idle)
  }

  /// Connects again at once: after a replacement (4409) or when the user asks.
  public func reconnectNow() {
    resetBackoff = true
    if runTask == nil {
      start()
    } else {
      waitTask?.cancel()
    }
  }

  /// Sends a session frame (signal, SessionConnected, SessionEnd) when online. Returns false otherwise:
  /// the session then recovers through the viewer's ICE restart or the server's timeouts.
  public func sendSession(_ payload: Rdesk_V1_AgentFrame.OneOf_Payload) async -> Bool {
    guard case .online = status, let ws = socket else { return false }
    do {
      try await send(payload, on: ws)
      return true
    } catch {
      return false
    }
  }

  /// Screen Recording or Accessibility changed; the server shows it to viewers.
  public func setPermissionsMissing(_ missing: [Rdesk_V1_Permission]) async {
    guard missing != permissionsMissing else { return }
    permissionsMissing = missing
    guard case .online = status, let ws = socket else { return }
    try? await sendState(.active, on: ws)
  }

  /// The Mac is about to sleep: tell the server (presence shows SLEEP) and disconnect.
  public func willSleep() async {
    guard !asleep else { return }
    asleep = true
    waitTask?.cancel()
    if case .online = status, let ws = socket {
      try? await sendState(.willSleep, on: ws)
      await ws.close(code: 1001)
    }
  }

  /// The Mac woke up: reconnect at once and report DID_WAKE.
  public func didWake() {
    guard asleep else { return }
    asleep = false
    justWoke = true
    resetBackoff = true
    wakeSignal?.resume()
    wakeSignal = nil
    waitTask?.cancel()
  }

  // MARK: - Loop

  private func run() async {
    var backoff = Backoff()
    while !Task.isCancelled {
      if asleep {
        setStatus(.asleep)
        await waitForWake()
        continue
      }
      if resetBackoff {
        backoff.reset()
        resetBackoff = false
      }
      setStatus(.connecting)
      let outcome = await connectOnce()
      if Task.isCancelled { break }
      if outcome.authenticated { backoff.reset() }
      if asleep { continue }

      let policy = ReconnectPolicy.after(closeCode: outcome.closeCode, revokedFrame: outcome.revokedFrame)
      handlers.log("disconnected: close \(outcome.closeCode.map(String.init) ?? "none"), policy \(policy)")
      switch policy {
      case .revoked:
        setStatus(.revoked)
        runTask = nil
        return
      case .replaced:
        setStatus(.replaced)
        runTask = nil
        return
      case .awaitingApproval(let seconds):
        setStatus(.awaitingApproval(retryAt: now().addingTimeInterval(seconds)))
        await wait(seconds: seconds)
      case .retryAfter(let seconds):
        let delay = max(seconds, backoff.next(random: random()))
        setStatus(.waiting(retryAt: now().addingTimeInterval(delay), closeCode: outcome.closeCode))
        await wait(seconds: delay)
      case .retry:
        let delay = backoff.next(random: random())
        setStatus(.waiting(retryAt: now().addingTimeInterval(delay), closeCode: outcome.closeCode))
        await wait(seconds: delay)
      }
    }
  }

  /// Waits, unless `reconnectNow`, `didWake`, `willSleep` or `stop` cuts it short.
  private func wait(seconds: Double) async {
    let sleeper = self.sleeper
    let task = Task { _ = try? await sleeper.sleep(seconds: seconds) }
    waitTask = task
    await task.value
    waitTask = nil
  }

  private func waitForWake() async {
    await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
      if asleep && !Task.isCancelled {
        wakeSignal = continuation
      } else {
        continuation.resume()
      }
    }
  }

  private struct Outcome {
    var authenticated = false
    var closeCode: Int?
    var revokedFrame = false
  }

  private enum ProtocolError: Error {
    case unexpected(String)
  }

  private func connectOnce() async -> Outcome {
    var outcome = Outcome()
    let ws: any WebSocket
    do {
      ws = try await dialer.connect(to: endpoint.agentWebSocketURL)
    } catch let closed as WebSocketClosed {
      outcome.closeCode = closed.code
      return outcome
    } catch {
      handlers.log("connect failed: \(type(of: error))")
      return outcome
    }
    socket = ws
    nextMessageID = 1
    var heartbeat: Task<Void, Never>?
    do {
      try await send(
        .hello(
          .with {
            $0.deviceID = identity.deviceID.uuidString.lowercased()
            $0.agentVersion = info.agentVersion
            $0.osVersion = info.osVersion
          }), on: ws)
      guard case .authChallenge(let challenge)? = try await receive(on: ws).payload else {
        throw ProtocolError.unexpected("expected AuthChallenge")
      }
      let signature = try identity.signer.sign(AgentAuth.message(nonce: challenge.nonce, deviceID: identity.deviceID))
      try await send(.authResponse(.with { $0.signature = signature }), on: ws)

      let ok: Rdesk_V1_AuthOk
      switch try await receive(on: ws).payload {
      case .authOk(let value)?:
        ok = value
      case .revoked?:
        outcome.revokedFrame = true
        outcome.closeCode = 4403
        await ws.close(code: 1000)
        socket = nil
        return outcome
      default:
        throw ProtocolError.unexpected("expected AuthOk")
      }
      outcome.authenticated = true
      setStatus(.online(deviceName: ok.deviceName))
      let state: Rdesk_V1_AgentState = justWoke ? .didWake : .active
      justWoke = false
      try await sendState(state, on: ws)
      let interval = ok.heartbeatIntervalS > 0 ? Double(ok.heartbeatIntervalS) : 20
      heartbeat = Task { await self.heartbeatLoop(on: ws, every: interval) }

      while true {
        let frame = try await receive(on: ws)
        if try await handle(frame, on: ws) {
          outcome.revokedFrame = true
          outcome.closeCode = 4403
          break
        }
      }
    } catch let closed as WebSocketClosed {
      outcome.closeCode = closed.code
    } catch {
      handlers.log("connection error: \(error)")
    }
    heartbeat?.cancel()
    socket = nil
    await ws.close(code: 1000)
    return outcome
  }

  /// Returns true when the server revoked the device.
  private func handle(_ frame: Rdesk_V1_ServerFrame, on ws: any WebSocket) async throws -> Bool {
    switch frame.payload {
    case .revoked?:
      return true
    case .sessionRequest(let request)?:
      let info = SessionRequestInfo(request)
      if let reason = await handlers.sessionRequest(info) {
        try await send(
          .sessionReject(
            .with {
              $0.sessionID = request.sessionID
              $0.reason = reason
            }), correlationID: frame.msgID, on: ws)
      } else {
        try await send(.sessionAccept(.with { $0.sessionID = request.sessionID }), correlationID: frame.msgID, on: ws)
        await handlers.sessionAccepted(info)
      }
    case .signal(let signal)?:
      await handlers.signal(signal)
    case .sessionEnd(let end)?:
      await handlers.sessionEnd(end)
    case .error(let error)?:
      handlers.log("server error: \(error.code)")
    case .authChallenge?, .authOk?, nil:
      break
    }
    return false
  }

  private func heartbeatLoop(on ws: any WebSocket, every seconds: Double) async {
    while !Task.isCancelled {
      do {
        try await sleeper.sleep(seconds: seconds)
        try await send(.heartbeat(Rdesk_V1_Heartbeat()), on: ws)
        try await withTimeout(seconds: Self.pingTimeout) { try await ws.ping() }
      } catch {
        if !Task.isCancelled {
          handlers.log("heartbeat failed: \(type(of: error))")
          await ws.close(code: 1001)
        }
        return
      }
    }
  }

  private func withTimeout(seconds: Double, _ body: @escaping @Sendable () async throws -> Void) async throws {
    let sleeper = self.sleeper
    try await withThrowingTaskGroup(of: Void.self) { group in
      group.addTask { try await body() }
      group.addTask {
        try await sleeper.sleep(seconds: seconds)
        throw WebSocketClosed(code: nil)
      }
      try await group.next()
      group.cancelAll()
    }
  }

  // MARK: - Frames

  private func sendState(_ state: Rdesk_V1_AgentState, on ws: any WebSocket) async throws {
    let missing = permissionsMissing
    try await send(
      .stateUpdate(
        .with {
          $0.state = state
          $0.permissionsMissing = missing
        }), on: ws)
  }

  private func send(
    _ payload: Rdesk_V1_AgentFrame.OneOf_Payload, correlationID: UInt64 = 0, on ws: any WebSocket
  ) async throws {
    var frame = Rdesk_V1_AgentFrame()
    frame.version = Self.protocolVersion
    frame.msgID = nextMessageID
    nextMessageID += 1
    frame.correlationID = correlationID
    frame.tsUnixMs = Int64(now().timeIntervalSince1970 * 1000)
    frame.payload = payload
    let data: Data = try frame.serializedBytes()
    try await ws.send(data)
  }

  private func receive(on ws: any WebSocket) async throws -> Rdesk_V1_ServerFrame {
    let data = try await ws.receive()
    return try Rdesk_V1_ServerFrame(serializedBytes: data)
  }

  private func setStatus(_ new: ConnectionStatus) {
    guard new != status else { return }
    status = new
    handlers.status(new)
  }
}
