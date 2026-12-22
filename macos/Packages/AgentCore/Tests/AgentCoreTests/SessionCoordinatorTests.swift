import Foundation
import RDProto
import Testing

@testable import AgentCore

/// A peer connection that records calls and lets the test emit peer events.
final class FakeMedia: SessionMedia, @unchecked Sendable {
  let events: AsyncStream<PeerEvent>
  private let continuation: AsyncStream<PeerEvent>.Continuation
  let calls = Locked<[String]>([])
  let sent = Locked<[(DataChannelLabel, Data)]>([])
  let presets = Locked<[VideoPreset]>([])
  var type: Rdesk_V1_ConnectionType = .relayUdp
  private let offers = Locked(0)

  init() {
    (events, continuation) = AsyncStream.makeStream()
  }

  func emit(_ event: PeerEvent) { continuation.yield(event) }

  func createOffer(iceRestart: Bool) async throws -> String {
    calls.update { $0.append(iceRestart ? "offer(restart)" : "offer") }
    offers.update { $0 += 1 }
    return "sdp-offer-\(offers.get())"
  }
  func setRemoteAnswer(_ sdp: String) async throws { calls.update { $0.append("answer:\(sdp)") } }
  func addRemoteCandidate(_ candidate: IceCandidateInfo) async throws {
    calls.update { $0.append("candidate:\(candidate.candidate)") }
  }
  func send(_ data: Data, on channel: DataChannelLabel) async -> Bool {
    sent.update { $0.append((channel, data)) }
    return true
  }
  func apply(_ preset: VideoPreset) async { presets.update { $0.append(preset) } }
  func connectionType() async -> Rdesk_V1_ConnectionType { type }
  func stats() async -> MediaStats {
    MediaStats(captureFps: 60, encodeMsAvg: 3, targetBitrateKbps: 8000, width: 1920, height: 1200)
  }
  func close() async {
    calls.update { $0.append("close") }
    continuation.finish()
  }

  func control() -> [Rdesk_V1_ControlMessage] {
    sent.get().filter { $0.0 == .control }.compactMap { try? Rdesk_V1_ControlMessage(serializedBytes: $0.1) }
  }
}

final class FakeFactory: SessionMediaFactory, @unchecked Sendable {
  let made = Locked<[FakeMedia]>([])
  let requests = Locked<[([IceServerConfig], VideoPreset)]>([])
  var fails = false

  func make(iceServers: [IceServerConfig], preset: VideoPreset) async throws -> any SessionMedia {
    requests.update { $0.append((iceServers, preset)) }
    if fails { throw TestFailure("no capture") }
    let media = FakeMedia()
    made.update { $0.append(media) }
    return media
  }

  var last: FakeMedia? { made.get().last }
}

final class FakeInput: InputInjector, @unchecked Sendable {
  let events = Locked<[Rdesk_V1_InputEvent]>([])
  let releases = Locked(0)
  func handle(_ event: Rdesk_V1_InputEvent) async { events.update { $0.append(event) } }
  func releaseAll() async { releases.update { $0 += 1 } }
}

/// A pasteboard in memory; `copy` stands for someone copying on the Mac.
final class FakeClipboard: ClipboardAccess, @unchecked Sendable {
  let text = Locked<String?>(nil)
  let count = Locked(0)
  let writes = Locked<[String]>([])

  func copy(_ value: String?) {
    text.update { $0 = value }
    count.update { $0 += 1 }
  }
  func changeCount() async -> Int { count.get() }
  func readText() async -> String? { text.get() }
  func writeText(_ value: String) async {
    writes.update { $0.append(value) }
    copy(value)
  }
}

final class SessionHarness: Sendable {
  let factory = FakeFactory()
  let input = FakeInput()
  let missing = Locked<[Rdesk_V1_Permission]>([])
  let status = Locked(Rdesk_V1_AgentStatus())
  let events = Locked<[SessionEvent]>([])
  let frames = Locked<[Rdesk_V1_AgentFrame.OneOf_Payload]>([])
  let sleeper: TestSleeper
  let coordinator: SessionCoordinator

  /// By default one stats report goes out, then the loop waits; the reconnect grace passes at once.
  init(
    sleeper: TestSleeper = TestSleeper(blocking: [SessionCoordinator.statsInterval: 1]),
    clipboard: FakeClipboard? = nil
  ) async {
    self.sleeper = sleeper
    let (missing, status, events) = (self.missing, self.status, self.events)
    coordinator = SessionCoordinator(
      factory: factory, input: input, clipboard: clipboard, permissionsMissing: { missing.get() },
      agentStatus: { status.get() },
      onEvent: { e in events.update { $0.append(e) } }, sleeper: sleeper)
    let frames = self.frames
    await coordinator.bind { payload in
      frames.update { $0.append(payload) }
      return true
    }
  }

  static let request = SessionRequestInfo(
    sessionID: "s-1", viewerUserAgent: "Edge 143",
    iceServers: [IceServerConfig(urls: ["turn:turn.example.com:3478"], username: "u", credential: "c")],
    preset: .smooth)

  /// Accepts `request` and waits for the offer.
  func startSession(_ request: SessionRequestInfo = SessionHarness.request) async throws -> FakeMedia {
    #expect(await coordinator.decide(request) == nil)
    await coordinator.start(request)
    let media = try #require(factory.last)
    #expect(await eventually { self.signals().contains { $0.offer.sdp.hasPrefix("sdp-offer") } })
    return media
  }

  func signals() -> [Rdesk_V1_Signal] {
    frames.get().compactMap { if case .signal(let s) = $0 { return s } else { return nil } }
  }

  func ends() -> [Rdesk_V1_SessionEnd] {
    frames.get().compactMap { if case .sessionEnd(let e) = $0 { return e } else { return nil } }
  }

  func signal(_ payload: Rdesk_V1_Signal.OneOf_Payload, session: String = "s-1") async {
    var s = Rdesk_V1_Signal()
    s.sessionID = session
    s.payload = payload
    await coordinator.handle(s)
  }
}

func inputEvent(seq: UInt64, _ payload: Rdesk_V1_InputEvent.OneOf_Event) -> Data {
  var e = Rdesk_V1_InputEvent()
  e.seq = seq
  e.event = payload
  return try! e.serializedBytes()  // swift-format-ignore: NeverForceUnwrap
}

@Suite(.timeLimit(.minutes(1))) struct SessionCoordinatorTests {
  @Test func declinesWithoutPermissions() async {
    let h = await SessionHarness()
    h.missing.update { $0 = [.accessibility] }
    #expect(await h.coordinator.decide(SessionHarness.request) == .permissionsMissing)
  }

  @Test func offersAnswersAndTricklesCandidates() async throws {
    let h = await SessionHarness()
    let media = try await h.startSession()
    #expect(h.events.get().first == .started(sessionID: "s-1", viewer: "Edge 143"))
    let request = try #require(h.factory.requests.get().first)
    #expect(request.0 == SessionHarness.request.iceServers)
    #expect(request.1 == .smooth)

    // A candidate before the answer waits for it; one after goes straight in.
    await h.signal(.candidate(.with { $0.candidate = "early" }))
    await h.signal(.answer(.with { $0.sdp = "sdp-answer" }))
    await h.signal(.candidate(.with { $0.candidate = "late" }))
    await h.signal(.answer(.with { $0.sdp = "other" }), session: "s-2")
    #expect(media.calls.get() == ["offer", "answer:sdp-answer", "candidate:early", "candidate:late"])

    media.emit(.localCandidate(IceCandidateInfo(candidate: "local", sdpMid: "0", sdpMLineIndex: 0)))
    #expect(await eventually { h.signals().contains { $0.candidate.candidate == "local" } })

    media.emit(.state(.connected))
    #expect(await eventually { h.events.get().contains(.connected(sessionID: "s-1", type: .relayUdp)) })
    let connected = h.frames.get().compactMap { if case .sessionConnected(let c) = $0 { return c } else { return nil } }
    #expect(connected.map(\.connectionType) == [.relayUdp])
    // Stats go out on the control channel once connected.
    #expect(await eventually { media.control().contains { $0.statsReport.width == 1920 } })

    // A second connected state (after an ICE restart) is not reported again.
    media.emit(.state(.connected))
    try await Task.sleep(for: .milliseconds(50))
    #expect(h.frames.get().filter { if case .sessionConnected = $0 { return true } else { return false } }.count == 1)
  }

  @Test func restartsIceOnRequest() async throws {
    let h = await SessionHarness()
    let media = try await h.startSession()
    await h.signal(.answer(.with { $0.sdp = "a1" }))
    await h.signal(.iceRestartRequest(Rdesk_V1_IceRestartRequest()))
    #expect(media.calls.get().suffix(1) == ["offer(restart)"])
    #expect(
      h.signals().filter { $0.offer.sdp.hasPrefix("sdp-offer") }.map(\.offer.sdp) == ["sdp-offer-1", "sdp-offer-2"])
    // Candidates wait again for the new answer.
    await h.signal(.candidate(.with { $0.candidate = "c" }))
    #expect(!media.calls.get().contains("candidate:c"))
    await h.signal(.answer(.with { $0.sdp = "a2" }))
    #expect(media.calls.get().suffix(2) == ["answer:a2", "candidate:c"])
  }

  @Test func routesInputAndDropsStaleMotion() async throws {
    let h = await SessionHarness()
    let media = try await h.startSession()
    media.emit(.channelMessage(.inputMotion, inputEvent(seq: 2, .pointerMove(.with { $0.x = 0.5 }))))
    media.emit(.channelMessage(.inputMotion, inputEvent(seq: 1, .pointerMove(.with { $0.x = 0.1 }))))
    media.emit(.channelMessage(.input, inputEvent(seq: 1, .key(.with { $0.code = "KeyA" }))))
    media.emit(.channelMessage(.input, Data([0xFF, 0xFF])))
    #expect(await eventually { h.input.events.get().count == 2 })
    try await Task.sleep(for: .milliseconds(50))
    #expect(h.input.events.get().map(\.pointerMove.x) == [0.5, 0])
    #expect(h.input.events.get().last?.key.code == "KeyA")
  }

  @Test func controlChannelQualityPingAndStatus() async throws {
    let h = await SessionHarness()
    h.status.update { $0.secureInput = true }
    let media = try await h.startSession()
    media.emit(.channelOpen(.control))
    #expect(await eventually { media.control().contains { $0.agentStatus.secureInput } })

    let quality = Rdesk_V1_ControlMessage.with { $0.setQuality = .with { $0.preset = .sharp } }
    media.emit(.channelMessage(.control, try quality.serializedBytes()))
    let capped = Rdesk_V1_ControlMessage.with {
      $0.setQuality = .with {
        $0.preset = .balanced
        $0.maxFps = 30
      }
    }
    media.emit(.channelMessage(.control, try capped.serializedBytes()))
    #expect(await eventually { media.presets.get().count == 2 })
    #expect(media.presets.get() == [.sharp, VideoPreset(maxSide: 1920, fps: 30, maxBitrateKbps: 12000)])

    let ping = Rdesk_V1_ControlMessage.with { $0.ping = .with { $0.tsMs = 77 } }
    media.emit(.channelMessage(.control, try ping.serializedBytes()))
    #expect(await eventually { media.control().contains { $0.pong.tsMs == 77 } })
  }

  @Test func serverEndReleasesInputAndClosesMedia() async throws {
    let h = await SessionHarness()
    let media = try await h.startSession()
    await h.coordinator.serverEnded(
      .with {
        $0.sessionID = "other"
        $0.reason = .userDisconnect
      })
    #expect(await h.coordinator.sessionID == "s-1")
    await h.coordinator.serverEnded(
      .with {
        $0.sessionID = "s-1"
        $0.reason = .userDisconnect
      })
    #expect(await h.coordinator.sessionID == nil)
    #expect(media.calls.get().last == "close")
    #expect(h.input.releases.get() == 1)
    #expect(h.ends().isEmpty)  // the server already knows
    #expect(h.events.get().last == .ended(sessionID: "s-1", reason: .userDisconnect))
  }

  @Test func localDisconnectTellsTheServer() async throws {
    let h = await SessionHarness()
    _ = try await h.startSession()
    await h.coordinator.disconnectLocally()
    #expect(h.ends().map(\.reason) == [.agentDisconnect])
    #expect(h.input.releases.get() == 1)
    await h.coordinator.disconnectLocally()  // nothing left to end
    #expect(h.ends().count == 1)
  }

  @Test func endsWithIceFailedWhenTheConnectionStaysDown() async throws {
    let h = await SessionHarness()
    let media = try await h.startSession()
    media.emit(.state(.connected))
    media.emit(.state(.disconnected))
    #expect(await eventually { h.ends().map(\.reason) == [.iceFailed] })
    #expect(h.sleeper.recorded.contains(SessionCoordinator.reconnectGrace))
    #expect(media.calls.get().last == "close")
  }

  @Test func recoveringInTimeKeepsTheSession() async throws {
    // The grace period waits until cancelled: the connection comes back first.
    let h = await SessionHarness(
      sleeper: TestSleeper(blocking: [SessionCoordinator.statsInterval: 0, SessionCoordinator.reconnectGrace: 0]))
    let media = try await h.startSession()
    media.emit(.state(.connected))
    media.emit(.state(.failed))
    media.emit(.state(.connected))
    try await Task.sleep(for: .milliseconds(100))
    #expect(h.ends().isEmpty)
    #expect(await h.coordinator.sessionID == "s-1")
  }

  @Test func setupFailureEndsWithError() async {
    let h = await SessionHarness()
    h.factory.fails = true
    await h.coordinator.start(SessionHarness.request)
    #expect(h.ends().map(\.reason) == [.error])
    #expect(h.events.get().last == .ended(sessionID: "s-1", reason: .error))
  }

  @Test func aNewSessionReplacesTheOld() async throws {
    let h = await SessionHarness()
    let first = try await h.startSession()
    await h.coordinator.start(SessionRequestInfo(sessionID: "s-2", viewerUserAgent: "Chrome"))
    #expect(first.calls.get().last == "close")
    #expect(await h.coordinator.sessionID == "s-2")
    #expect(h.input.releases.get() == 1)
    // The same id again does nothing.
    await h.coordinator.start(SessionRequestInfo(sessionID: "s-2", viewerUserAgent: "Chrome"))
    #expect(h.factory.made.get().count == 2)
  }

  // MARK: - Clipboard

  private func clipboardHarness() async -> (SessionHarness, FakeClipboard) {
    let clipboard = FakeClipboard()
    let sleeper = TestSleeper(
      blocking: [SessionCoordinator.statsInterval: 0], ticking: [SessionCoordinator.clipboardInterval])
    return (await SessionHarness(sleeper: sleeper, clipboard: clipboard), clipboard)
  }

  private func clipboardMessages(_ media: FakeMedia) -> [Rdesk_V1_ClipboardMessage] {
    media.sent.get().filter { $0.0 == .clipboard }.compactMap {
      try? Rdesk_V1_ClipboardMessage(serializedBytes: $0.1)
    }
  }

  @Test func sendsWhatIsCopiedOnTheMacDuringTheSession() async throws {
    let (h, clipboard) = await clipboardHarness()
    clipboard.copy("copied before")
    let media = try await h.startSession()
    media.emit(.state(.connected))
    media.emit(.channelOpen(.clipboard))
    try await Task.sleep(for: .milliseconds(60))
    #expect(clipboardMessages(media).isEmpty)

    clipboard.copy("héllo from the Mac")
    #expect(await eventually { self.clipboardMessages(media).count == 1 })
    let update = try #require(clipboardMessages(media).first?.update)
    #expect(update.seq == 1)
    #expect(update.origin == .agent)
    #expect(update.items.map(\.mime) == ["text/plain"])
    #expect(String(data: try #require(update.items.first?.data), encoding: .utf8) == "héllo from the Mac")

    // Copying the same text again, an image (no text) or something too large sends nothing.
    clipboard.copy("héllo from the Mac")
    clipboard.copy(nil)
    clipboard.copy(String(repeating: "x", count: ClipboardLimits.maxBytes + 1))
    try await Task.sleep(for: .milliseconds(60))
    #expect(clipboardMessages(media).count == 1)
    clipboard.copy("second")
    #expect(await eventually { self.clipboardMessages(media).last?.update.seq == 2 })
  }

  @Test func writesTheViewersTextThenAcknowledgesWithoutEcho() async throws {
    let (h, clipboard) = await clipboardHarness()
    let media = try await h.startSession()
    media.emit(.state(.connected))
    media.emit(.channelOpen(.clipboard))
    let update = Rdesk_V1_ClipboardMessage.with {
      $0.update = .with {
        $0.seq = 7
        $0.origin = .viewer
        $0.items = [
          .with { item in
            item.mime = "text/plain"; item.data = Data("from Windows".utf8)
          }
        ]
      }
    }
    media.emit(.channelMessage(.clipboard, try update.serializedBytes()))
    #expect(await eventually { self.clipboardMessages(media).contains { $0.ack.seq == 7 } })
    #expect(clipboard.writes.get() == ["from Windows"])
    // What came from the viewer does not go back to it.
    try await Task.sleep(for: .milliseconds(60))
    #expect(clipboardMessages(media).filter { $0.update.seq > 0 }.isEmpty)
  }
}
