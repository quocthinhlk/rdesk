import CryptoKit
import Foundation
import RDProto
import Testing

@testable import AgentCore

/// What the agent did on a fake socket.
enum AgentAction: Sendable, Equatable {
  case frame(Rdesk_V1_AgentFrame)
  case ping
  case closed(code: Int)
}

/// One scripted server-side WebSocket.
final class FakeSocket: WebSocket, @unchecked Sendable {
  let toAgent = AsyncQueue<Result<Data, WebSocketClosed>>()
  let actions = AsyncQueue<AgentAction>()
  private let lock = NSLock()
  private var closed = false
  let answersPings: Bool

  init(answersPings: Bool = true) { self.answersPings = answersPings }

  func send(_ data: Data) async throws {
    if lock.withLock({ closed }) { throw WebSocketClosed(code: nil) }
    await actions.push(.frame(try Rdesk_V1_AgentFrame(serializedBytes: data)))
  }

  func receive() async throws -> Data {
    let next = await toAgent.pop()
    switch next {
    case .success(let data):
      return data
    case .failure(let closed):
      await toAgent.push(next)  // every later receive fails the same way
      throw closed
    }
  }

  func ping() async throws {
    await actions.push(.ping)
    if !answersPings { try await Task.sleep(for: .seconds(3600)) }
  }

  func close(code: Int) async {
    let first: Bool = lock.withLock {
      defer { closed = true }
      return !closed
    }
    guard first else { return }
    await actions.push(.closed(code: code))
    await toAgent.push(.failure(WebSocketClosed(code: nil)))
  }

  // MARK: server side

  func serverSend(_ payload: Rdesk_V1_ServerFrame.OneOf_Payload, msgID: UInt64 = 100) async throws {
    var frame = Rdesk_V1_ServerFrame()
    frame.version = 1
    frame.msgID = msgID
    frame.payload = payload
    await toAgent.push(.success(try frame.serializedBytes()))
  }

  func serverClose(code: Int?) async {
    lock.withLock { closed = true }
    await toAgent.push(.failure(WebSocketClosed(code: code)))
  }

  /// The next frame the agent sent; skips pings.
  func nextFrame(timeout: Double = 3) async throws -> Rdesk_V1_AgentFrame {
    let deadline = Date().addingTimeInterval(timeout)
    while Date() < deadline {
      guard let action = await actions.pop(timeout: deadline.timeIntervalSinceNow) else { break }
      if case .frame(let frame) = action { return frame }
    }
    throw TestFailure("no frame within \(timeout) s")
  }

  func nextAction(timeout: Double = 3) async throws -> AgentAction {
    guard let action = await actions.pop(timeout: timeout) else { throw TestFailure("no action") }
    return action
  }
}

struct TestFailure: Error, CustomStringConvertible {
  let description: String
  init(_ description: String) { self.description = description }
}

final class FakeDialer: WebSocketDialer, @unchecked Sendable {
  let sockets = AsyncQueue<FakeSocket>()
  private let lock = NSLock()
  private var dials = 0
  var answersPings = true

  var dialCount: Int { lock.withLock { dials } }

  func connect(to url: URL) async throws -> any WebSocket {
    #expect(url.absoluteString == "wss://rdesk.example.com/v1/agent/ws")
    let socket = FakeSocket(answersPings: answersPings)
    lock.withLock { dials += 1 }
    await sockets.push(socket)
    return socket
  }

  func next(timeout: Double = 3) async throws -> FakeSocket {
    guard let socket = await sockets.pop(timeout: timeout) else { throw TestFailure("agent did not dial") }
    return socket
  }
}

final class Harness: Sendable {
  let signer = SoftwareSigner()
  let deviceID = UUID()
  let dialer = FakeDialer()
  let sleeper: TestSleeper
  let statuses = Locked<[ConnectionStatus]>([])
  let sessionRequests = Locked<[SessionRequestInfo]>([])
  let connection: AgentConnection
  static let heartbeat: UInt32 = 7

  init(
    sleeper: TestSleeper = TestSleeper(blocking: [Double(Harness.heartbeat): 0]),
    sessionRequest: @escaping @Sendable (SessionRequestInfo) async -> Rdesk_V1_SessionRejectReason? = { _ in .error },
    sessionAccepted: @escaping @Sendable (SessionRequestInfo) async -> Void = { _ in },
    signal: @escaping @Sendable (Rdesk_V1_Signal) async -> Void = { _ in },
    sessionEnd: @escaping @Sendable (Rdesk_V1_SessionEnd) async -> Void = { _ in }
  ) throws {
    self.sleeper = sleeper
    let statuses = self.statuses
    let requests = self.sessionRequests
    connection = AgentConnection(
      endpoint: try ServerEndpoint("https://rdesk.example.com", allowInsecureLocalhost: false),
      identity: AgentIdentity(deviceID: deviceID, signer: signer),
      info: AgentInfo(agentVersion: "0.1.0 (1)", osVersion: "26.4"),
      dialer: dialer,
      handlers: AgentHandlers(
        status: { status in statuses.update { $0.append(status) } },
        sessionRequest: { info in
          requests.update { $0.append(info) }
          return await sessionRequest(info)
        }, sessionAccepted: sessionAccepted, signal: signal, sessionEnd: sessionEnd),
      sleeper: sleeper, random: { 0.5 }, now: { Date(timeIntervalSince1970: 1000) })
  }

  /// Runs the handshake on the next socket and returns it, online.
  func authenticate(deviceName: String = "Mac", expectState: Rdesk_V1_AgentState = .active) async throws -> FakeSocket {
    let socket = try await dialer.next()
    let hello = try await socket.nextFrame()
    #expect(hello.hello.deviceID == deviceID.uuidString.lowercased())
    let nonce = Data((0..<32).map { _ in UInt8.random(in: 0...255) })
    try await socket.serverSend(.authChallenge(.with { $0.nonce = nonce }))
    let response = try await socket.nextFrame()
    let signature = try P256.Signing.ECDSASignature(derRepresentation: response.authResponse.signature)
    #expect(signer.key.publicKey.isValidSignature(signature, for: AgentAuth.message(nonce: nonce, deviceID: deviceID)))
    try await socket.serverSend(
      .authOk(
        .with {
          $0.heartbeatIntervalS = Harness.heartbeat
          $0.deviceName = deviceName
        }))
    let state = try await socket.nextFrame()
    #expect(state.stateUpdate.state == expectState)
    return socket
  }

  func waitFor(_ status: ConnectionStatus) async -> Bool {
    await eventually { [statuses] in statuses.get().last == status }
  }

  func waitFor(_ match: @escaping @Sendable (ConnectionStatus) -> Bool) async -> Bool {
    await eventually { [statuses] in statuses.get().last.map(match) ?? false }
  }
}

@Suite(.timeLimit(.minutes(1))) struct AgentConnectionTests {
  @Test func authenticatesAndReportsState() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.dialer.next()
    let hello = try await socket.nextFrame()
    #expect(hello.version == 1)
    #expect(hello.msgID == 1)
    #expect(hello.hello.agentVersion == "0.1.0 (1)")
    #expect(hello.hello.osVersion == "26.4")
    await socket.toAgent.push(.failure(WebSocketClosed(code: 4401)))  // refuse this one
    let refused = ConnectionStatus.waiting(retryAt: Date(timeIntervalSince1970: 1001), closeCode: 4401)
    #expect(await eventually { h.statuses.get().contains(refused) })

    let online = try await h.authenticate(deviceName: "MacBook")
    #expect(await h.waitFor(.online(deviceName: "MacBook")))
    #expect(h.statuses.get().contains(.connecting))
    await h.connection.stop()
    #expect(try await online.nextAction() == .closed(code: 1000))
    #expect(await h.waitFor(.idle))
  }

  @Test func declinesSessionRequests() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.authenticate()
    try await socket.serverSend(
      .sessionRequest(
        .with {
          $0.sessionID = "s-1"
          $0.viewerUserAgent = "Chrome 143"
        }), msgID: 42)
    let reject = try await socket.nextFrame()
    #expect(reject.sessionReject.sessionID == "s-1")
    #expect(reject.sessionReject.reason == .error)
    #expect(reject.correlationID == 42)
    #expect(h.sessionRequests.get() == [SessionRequestInfo(sessionID: "s-1", viewerUserAgent: "Chrome 143")])
    await h.connection.stop()
  }

  @Test func acceptsSessionsAndRoutesTheirFrames() async throws {
    let accepted = Locked<[String]>([])
    let routed = Locked<[String]>([])
    let h = try Harness(
      sessionRequest: { _ in nil },
      sessionAccepted: { info in accepted.update { $0.append(info.sessionID) } },
      signal: { s in routed.update { $0.append("signal:\(s.sessionID)") } },
      sessionEnd: { e in routed.update { $0.append("end:\(e.sessionID)") } })
    await h.connection.start()
    #expect(await h.connection.sendSession(.sessionEnd(.with { $0.sessionID = "early" })) == false)
    let socket = try await h.authenticate()
    try await socket.serverSend(
      .sessionRequest(
        .with {
          $0.sessionID = "s-1"
          $0.iceServers = [.with { $0.urls = ["stun:stun.example.com"] }]
          $0.requestedPreset = .sharp
        }), msgID: 9)
    let accept = try await socket.nextFrame()
    #expect(accept.sessionAccept.sessionID == "s-1")
    #expect(accept.correlationID == 9)
    #expect(await eventually { accepted.get() == ["s-1"] })
    let info = try #require(h.sessionRequests.get().first)
    #expect(info.iceServers == [IceServerConfig(urls: ["stun:stun.example.com"])])
    #expect(info.preset == .sharp)

    try await socket.serverSend(.signal(.with { $0.sessionID = "s-1" }))
    try await socket.serverSend(.sessionEnd(.with { $0.sessionID = "s-1" }))
    #expect(await eventually { routed.get() == ["signal:s-1", "end:s-1"] })

    #expect(await h.connection.sendSession(.signal(.with { $0.sessionID = "s-1" })))
    #expect(try await socket.nextFrame().signal.sessionID == "s-1")
    await h.connection.stop()
  }

  @Test func revokedWhileOnlineStopsForGood() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.authenticate()
    try await socket.serverSend(.revoked(Rdesk_V1_Revoked()))
    await socket.serverClose(code: 4403)
    #expect(await h.waitFor(.revoked))
    try await Task.sleep(for: .milliseconds(50))
    #expect(h.dialer.dialCount == 1)
  }

  @Test func revokedInsteadOfAuthOk() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.dialer.next()
    _ = try await socket.nextFrame()
    try await socket.serverSend(.authChallenge(.with { $0.nonce = Data(count: 32) }))
    _ = try await socket.nextFrame()
    try await socket.serverSend(.revoked(Rdesk_V1_Revoked()))
    #expect(await h.waitFor(.revoked))
    #expect(h.dialer.dialCount == 1)
  }

  @Test func replacedWaitsForTheUser() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.authenticate()
    await socket.serverClose(code: 4409)
    #expect(await h.waitFor(.replaced))
    try await Task.sleep(for: .milliseconds(50))
    #expect(h.dialer.dialCount == 1)
    await h.connection.reconnectNow()
    _ = try await h.authenticate()
    #expect(await h.waitFor(.online(deviceName: "Mac")))
    await h.connection.stop()
  }

  @Test func reconnectsWithBackoffAfterABrokenConnection() async throws {
    let h = try Harness()
    await h.connection.start()
    let first = try await h.authenticate()
    await first.serverClose(code: nil)
    _ = try await h.authenticate()
    #expect(h.statuses.get().contains(.waiting(retryAt: Date(timeIntervalSince1970: 1001), closeCode: nil)))
    // Authenticated before: the backoff starts at 1 s again.
    #expect(h.sleeper.recorded.filter { $0 != Double(Harness.heartbeat) } == [1])
    await h.connection.stop()
  }

  @Test func backoffGrowsWhileAuthenticationFails() async throws {
    let h = try Harness()
    await h.connection.start()
    for _ in 0..<3 {
      let socket = try await h.dialer.next()
      _ = try await socket.nextFrame()
      await socket.serverClose(code: 1006)
    }
    _ = try await h.dialer.next()
    #expect(h.sleeper.recorded == [1, 2, 4])
    await h.connection.stop()
  }

  @Test func pendingDeviceAndRateLimitWaitLonger() async throws {
    let h = try Harness()
    await h.connection.start()
    var socket = try await h.dialer.next()
    _ = try await socket.nextFrame()
    await socket.serverClose(code: 4403)  // no Revoked frame: not approved yet
    socket = try await h.dialer.next()
    #expect(h.statuses.get().contains(.awaitingApproval(retryAt: Date(timeIntervalSince1970: 1060))))
    _ = try await socket.nextFrame()
    await socket.serverClose(code: 4429)
    _ = try await h.dialer.next()
    #expect(h.sleeper.recorded == [60, 30])
    await h.connection.stop()
  }

  @Test func sleepAndWake() async throws {
    let h = try Harness()
    await h.connection.start()
    let socket = try await h.authenticate()
    await h.connection.willSleep()
    #expect(try await socket.nextFrame().stateUpdate.state == .willSleep)
    #expect(try await socket.nextAction() == .closed(code: 1001))
    #expect(await h.waitFor(.asleep))
    #expect(h.dialer.dialCount == 1)
    await h.connection.didWake()
    _ = try await h.authenticate(expectState: .didWake)
    await h.connection.stop()
  }

  @Test func reportsPermissionChangesWhileOnline() async throws {
    let h = try Harness()
    await h.connection.setPermissionsMissing([.screenRecording, .accessibility])
    await h.connection.start()
    let socket = try await h.dialer.next()
    _ = try await socket.nextFrame()
    try await socket.serverSend(.authChallenge(.with { $0.nonce = Data(count: 32) }))
    _ = try await socket.nextFrame()
    try await socket.serverSend(.authOk(.with { $0.heartbeatIntervalS = Harness.heartbeat }))
    #expect(try await socket.nextFrame().stateUpdate.permissionsMissing == [.screenRecording, .accessibility])
    await h.connection.setPermissionsMissing([.accessibility])
    let update = try await socket.nextFrame().stateUpdate
    #expect(update.state == .active)
    #expect(update.permissionsMissing == [.accessibility])
    await h.connection.stop()
  }

  @Test func sendsHeartbeatsAndPings() async throws {
    let h = try Harness(sleeper: TestSleeper(blocking: [Double(Harness.heartbeat): 2, AgentConnection.pingTimeout: 0]))
    await h.connection.start()
    let socket = try await h.authenticate()
    var heartbeats = 0
    var pings = 0
    while heartbeats < 2 || pings < 2 {
      switch try await socket.nextAction() {
      case .frame(let frame):
        #expect(frame.heartbeat == Rdesk_V1_Heartbeat())
        heartbeats += 1
      case .ping:
        pings += 1
      case .closed:
        Issue.record("closed")
        return
      }
    }
    await h.connection.stop()
  }

  @Test func reconnectsWhenAPongNeverComes() async throws {
    let h = try Harness(sleeper: TestSleeper(blocking: [Double(Harness.heartbeat): 1]))
    h.dialer.answersPings = false
    await h.connection.start()
    let socket = try await h.authenticate()
    #expect(try await socket.nextFrame().heartbeat == Rdesk_V1_Heartbeat())
    #expect(try await socket.nextAction() == .ping)
    #expect(try await socket.nextAction() == .closed(code: 1001))
    _ = try await h.dialer.next()
    await h.connection.stop()
  }
}
