import Foundation
import RDProto

/// Runs the agent's side of a control session (docs/PROTOCOL.md §2.4–2.7): at most one at a time.
///
/// The agent offers; the viewer answers. ICE candidates go through the server. Input from the
/// viewer goes to the `InputInjector`; every key and button is released when the session ends.
public actor SessionCoordinator {
  /// How long a broken peer connection may take to come back (ICE restart) before the session ends.
  public static let reconnectGrace: Double = 20
  public static let statsInterval: Double = 1
  /// How often the Mac's clipboard is checked for something new to send.
  public static let clipboardInterval: Double = 0.25

  public typealias Send = @Sendable (Rdesk_V1_AgentFrame.OneOf_Payload) async -> Bool

  private let factory: any SessionMediaFactory
  private let input: any InputInjector
  private let clipboard: (any ClipboardAccess)?
  private let permissionsMissing: @Sendable () -> [Rdesk_V1_Permission]
  private let agentStatus: @Sendable () -> Rdesk_V1_AgentStatus
  private let onEvent: @Sendable (SessionEvent) -> Void
  private let sleeper: any Sleeper
  private let log: @Sendable (String) -> Void
  private var send: Send = { _ in false }

  private final class Active {
    let id: String
    let generation = UUID()
    var media: (any SessionMedia)?
    var tasks: [Task<Void, Never>] = []
    var lostTask: Task<Void, Never>?
    var peerState: PeerState = .new
    var connectedOnce = false
    var remoteSet = false
    var pendingCandidates: [IceCandidateInfo] = []
    var lastMotionSeq: UInt64 = 0
    var lastStatus: Rdesk_V1_AgentStatus?
    /// The clipboard's change count when last looked at; nil until the clipboard channel opened.
    var clipboardCount: Int?
    /// The text both sides have now, so that it is not sent back where it came from.
    var clipboardSynced: String?
    var clipboardSeq: UInt64 = 0

    init(id: String) { self.id = id }
  }

  private var active: Active?

  public init(
    factory: any SessionMediaFactory, input: any InputInjector, clipboard: (any ClipboardAccess)? = nil,
    permissionsMissing: @escaping @Sendable () -> [Rdesk_V1_Permission],
    agentStatus: @escaping @Sendable () -> Rdesk_V1_AgentStatus = { Rdesk_V1_AgentStatus() },
    onEvent: @escaping @Sendable (SessionEvent) -> Void, sleeper: any Sleeper = TaskSleeper(),
    log: @escaping @Sendable (String) -> Void = { _ in }
  ) {
    self.factory = factory
    self.input = input
    self.clipboard = clipboard
    self.permissionsMissing = permissionsMissing
    self.agentStatus = agentStatus
    self.onEvent = onEvent
    self.sleeper = sleeper
    self.log = log
  }

  /// Where frames for the server go; set once the connection exists.
  public func bind(send: @escaping Send) {
    self.send = send
  }

  /// The id of the running session, if any.
  public var sessionID: String? { active?.id }

  /// Handlers for `AgentConnection` that route session frames here.
  public nonisolated func handlers(
    status: @escaping @Sendable (ConnectionStatus) -> Void, log: @escaping @Sendable (String) -> Void = { _ in }
  ) -> AgentHandlers {
    AgentHandlers(
      status: status,
      sessionRequest: { [self] request in await decide(request) },
      sessionAccepted: { [self] request in await start(request) },
      signal: { [self] signal in await handle(signal) },
      sessionEnd: { [self] end in await serverEnded(end) },
      log: log)
  }

  // MARK: - Server side

  /// nil accepts the request; a reason declines it.
  public func decide(_ request: SessionRequestInfo) -> Rdesk_V1_SessionRejectReason? {
    if !permissionsMissing().isEmpty { return .permissionsMissing }
    return nil
  }

  /// Called after SessionAccept went out: builds the media and sends the offer.
  public func start(_ request: SessionRequestInfo) async {
    if let current = active {
      if current.id == request.sessionID { return }
      // The server ends a session before it grants a new one (takeover); be safe anyway.
      await end(current, reason: .takenOver, notify: false)
    }
    let session = Active(id: request.sessionID)
    active = session
    onEvent(.started(sessionID: session.id, viewer: request.viewerUserAgent))
    log("session \(session.id) accepted")
    do {
      let media = try await factory.make(iceServers: request.iceServers, preset: VideoPreset(request.preset))
      guard active === session else {
        await media.close()
        return
      }
      session.media = media
      let generation = session.generation
      session.tasks.append(
        Task { [weak self] in
          for await event in media.events { await self?.peerEvent(event, generation: generation) }
        })
      let sdp = try await media.createOffer(iceRestart: false)
      guard active === session else { return }
      _ = await send(.signal(Self.signal(session.id, .offer(.with { $0.sdp = sdp }))))
    } catch {
      log("session \(session.id) setup failed: \(type(of: error))")
      await end(session, reason: .error, notify: true)
    }
  }

  public func handle(_ signal: Rdesk_V1_Signal) async {
    guard let session = active, session.id == signal.sessionID, let media = session.media else { return }
    do {
      switch signal.payload {
      case .answer(let answer)?:
        try await media.setRemoteAnswer(answer.sdp)
        session.remoteSet = true
        let pending = session.pendingCandidates
        session.pendingCandidates = []
        for candidate in pending { try? await media.addRemoteCandidate(candidate) }
      case .candidate(let c)?:
        let candidate = IceCandidateInfo(
          candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: Int32(clamping: c.sdpMlineIndex))
        if session.remoteSet {
          try await media.addRemoteCandidate(candidate)
        } else {
          session.pendingCandidates.append(candidate)
        }
      case .iceRestartRequest?:
        session.remoteSet = false
        let sdp = try await media.createOffer(iceRestart: true)
        guard active === session else { return }
        _ = await send(.signal(Self.signal(session.id, .offer(.with { $0.sdp = sdp }))))
      case .offer?, nil:
        break
      }
    } catch {
      log("session \(session.id) signal failed: \(type(of: error))")
    }
  }

  /// The server ended the session (viewer left, takeover, timeout, revocation).
  public func serverEnded(_ end: Rdesk_V1_SessionEnd) async {
    guard let session = active, session.id == end.sessionID else { return }
    await self.end(session, reason: end.reason, notify: false)
  }

  // MARK: - Mac side

  /// The user ended the session on the Mac (CLAUDE.md §7.9).
  public func disconnectLocally() async {
    guard let session = active else { return }
    await end(session, reason: .agentDisconnect, notify: true)
  }

  // MARK: - Peer events

  /// The running session if it is still the one `generation` names.
  private func current(_ generation: UUID) -> Active? {
    guard let session = active, session.generation == generation else { return nil }
    return session
  }

  private func peerEvent(_ event: PeerEvent, generation: UUID) async {
    guard let session = current(generation), let media = session.media else { return }
    switch event {
    case .localCandidate(let c):
      let candidate = Rdesk_V1_IceCandidate.with {
        $0.candidate = c.candidate
        $0.sdpMid = c.sdpMid
        $0.sdpMlineIndex = UInt32(clamping: c.sdpMLineIndex)
      }
      _ = await send(.signal(Self.signal(session.id, .candidate(candidate))))
    case .state(let state):
      await peerState(state, for: session, media: media)
    case .channelOpen(.control):
      await sendStatus(for: session, media: media, force: true)
    case .channelOpen(.clipboard):
      await startClipboard(for: session)
    case .channelOpen:
      break
    case .channelMessage(let label, let data):
      await channelMessage(label, data, for: session, media: media)
    }
  }

  private func peerState(_ state: PeerState, for session: Active, media: any SessionMedia) async {
    session.peerState = state
    switch state {
    case .connected:
      session.lostTask?.cancel()
      session.lostTask = nil
      guard !session.connectedOnce else { return }
      session.connectedOnce = true
      let type = await media.connectionType()
      guard active === session else { return }
      _ = await send(
        .sessionConnected(
          .with {
            $0.sessionID = session.id
            $0.connectionType = type
          }))
      onEvent(.connected(sessionID: session.id, type: type))
      let generation = session.generation
      session.tasks.append(Task { [weak self] in await self?.statsLoop(generation: generation) })
    case .disconnected, .failed:
      guard session.lostTask == nil else { return }
      let sleeper = self.sleeper
      let generation = session.generation
      session.lostTask = Task { [weak self] in
        guard (try? await sleeper.sleep(seconds: Self.reconnectGrace)) != nil else { return }
        await self?.lostTimeout(generation: generation)
      }
    case .new, .connecting, .closed:
      break
    }
  }

  private func lostTimeout(generation: UUID) async {
    guard let session = current(generation), session.peerState != .connected else { return }
    log("session \(session.id): connection did not come back")
    await end(session, reason: .iceFailed, notify: true)
  }

  private func channelMessage(
    _ label: DataChannelLabel, _ data: Data, for session: Active, media: any SessionMedia
  ) async {
    switch label {
    case .input, .inputMotion:
      guard let event = try? Rdesk_V1_InputEvent(serializedBytes: data) else { return }
      if label == .inputMotion {
        // Motion is unordered and may arrive late: only the newest position counts.
        guard event.seq > session.lastMotionSeq else { return }
        session.lastMotionSeq = event.seq
      }
      await input.handle(event)
    case .control:
      guard let message = try? Rdesk_V1_ControlMessage(serializedBytes: data) else { return }
      switch message.payload {
      case .setQuality(let quality)?:
        var preset = VideoPreset(quality.preset)
        if quality.maxFps > 0 || quality.maxBitrateKbps > 0 {
          preset = VideoPreset(
            maxSide: preset.maxSide, fps: quality.maxFps > 0 ? Int(quality.maxFps) : preset.fps,
            maxBitrateKbps: quality.maxBitrateKbps > 0 ? Int(quality.maxBitrateKbps) : preset.maxBitrateKbps)
        }
        await media.apply(preset)
      case .ping(let ping)?:
        let pong = Rdesk_V1_ControlMessage.with { $0.pong = .with { $0.tsMs = ping.tsMs } }
        if let bytes: Data = try? pong.serializedBytes() { await media.send(bytes, on: .control) }
      default:
        break
      }
    case .clipboard:
      await clipboardMessage(data, for: session, media: media)
    case .cursor, .file:
      break  // the cursor only goes out; files come with stage 4
    }
  }

  // MARK: - Clipboard (docs/PROTOCOL.md §2.8)

  /// Only what is copied during the session goes to the viewer, not what was there before.
  private func startClipboard(for session: Active) async {
    guard let clipboard, session.clipboardCount == nil else { return }
    session.clipboardCount = await clipboard.changeCount()
    let generation = session.generation
    session.tasks.append(Task { [weak self] in await self?.clipboardLoop(generation: generation) })
  }

  private func clipboardLoop(generation: UUID) async {
    while !Task.isCancelled {
      guard (try? await sleeper.sleep(seconds: Self.clipboardInterval)) != nil else { return }
      guard let clipboard, let session = current(generation), let media = session.media else { return }
      let count = await clipboard.changeCount()
      guard count != session.clipboardCount else { continue }
      session.clipboardCount = count
      guard let text = await clipboard.readText(), !text.isEmpty, text != session.clipboardSynced,
        text.utf8.count <= ClipboardLimits.maxBytes
      else { continue }
      session.clipboardSynced = text
      session.clipboardSeq += 1
      let seq = session.clipboardSeq
      let update = Rdesk_V1_ClipboardMessage.with {
        $0.update = .with {
          $0.seq = seq
          $0.origin = .agent
          $0.items = [
            .with { item in
              item.mime = "text/plain"; item.data = Data(text.utf8)
            }
          ]
        }
      }
      if let bytes: Data = try? update.serializedBytes() { _ = await media.send(bytes, on: .clipboard) }
    }
  }

  /// Writes the viewer's text before acknowledging it: the viewer holds back the paste key until the ack.
  private func clipboardMessage(_ data: Data, for session: Active, media: any SessionMedia) async {
    guard let message = try? Rdesk_V1_ClipboardMessage(serializedBytes: data),
      case .update(let update)? = message.payload
    else { return }
    let item = update.items.first { $0.mime.hasPrefix("text/plain") }
    if let clipboard, let item, item.data.count <= ClipboardLimits.maxBytes,
      let text = String(data: item.data, encoding: .utf8), text != session.clipboardSynced
    {
      session.clipboardSynced = text
      await clipboard.writeText(text)
      // The write bumps the change count; it must not be taken for a copy on the Mac.
      if session.clipboardCount != nil { session.clipboardCount = await clipboard.changeCount() }
    }
    let ack = Rdesk_V1_ClipboardMessage.with { $0.ack = .with { $0.seq = update.seq } }
    if let bytes: Data = try? ack.serializedBytes() { _ = await media.send(bytes, on: .clipboard) }
  }

  private func statsLoop(generation: UUID) async {
    while !Task.isCancelled {
      guard (try? await sleeper.sleep(seconds: Self.statsInterval)) != nil else { return }
      guard let session = current(generation), let media = session.media else { return }
      let stats = await media.stats()
      let report = Rdesk_V1_ControlMessage.with {
        $0.statsReport = .with {
          $0.captureFps = stats.captureFps
          $0.encodeMsAvg = stats.encodeMsAvg
          $0.targetBitrateKbps = stats.targetBitrateKbps
          $0.width = stats.width
          $0.height = stats.height
        }
      }
      if let bytes: Data = try? report.serializedBytes() { await media.send(bytes, on: .control) }
      await sendStatus(for: session, media: media, force: false)
    }
  }

  /// AgentStatus goes out when the control channel opens and whenever it changes.
  private func sendStatus(for session: Active, media: any SessionMedia, force: Bool) async {
    let status = agentStatus()
    guard force || status != session.lastStatus else { return }
    session.lastStatus = status
    let message = Rdesk_V1_ControlMessage.with { $0.agentStatus = status }
    if let bytes: Data = try? message.serializedBytes() { await media.send(bytes, on: .control) }
  }

  // MARK: - Teardown

  private func end(_ session: Active, reason: Rdesk_V1_SessionEndReason, notify: Bool) async {
    guard active === session else { return }
    active = nil
    for task in session.tasks { task.cancel() }
    session.lostTask?.cancel()
    await input.releaseAll()
    await session.media?.close()
    if notify {
      _ = await send(
        .sessionEnd(
          .with {
            $0.sessionID = session.id
            $0.reason = reason
          }))
    }
    log("session \(session.id) ended: \(reason)")
    onEvent(.ended(sessionID: session.id, reason: reason))
  }

  private static func signal(_ sessionID: String, _ payload: Rdesk_V1_Signal.OneOf_Payload) -> Rdesk_V1_Signal {
    var signal = Rdesk_V1_Signal()
    signal.sessionID = sessionID
    signal.payload = payload
    return signal
  }
}
