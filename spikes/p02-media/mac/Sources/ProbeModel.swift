import AppKit
import Observation
import os
@preconcurrency import WebRTC

@MainActor
@Observable
final class ProbeModel {
  private struct Stats: Encodable {
    let type = "stats"
    let preset: String
    let captureFps: Int
    let cpuPercent: Double
    let memoryMB: Double
    let encoder: String
    let encodeMs: Double
    let limitation: String
    let probe: [String: Double]
  }
  private struct Event: Encodable {
    let type = "event"
    let text: String
  }
  private struct ControlMessage: Decodable { let type: String }

  private(set) var running = false
  private(set) var hasPermission = CGPreflightScreenCaptureAccess()
  private(set) var summary = ""
  private(set) var events: [String] = []
  var preset = Preset.all[0]

  private let log = Logger(subsystem: "dev.rdesk.spike.mediaprobe", category: "probe")
  private let factory = ProbeModel.makeFactory()
  @ObservationIgnored private lazy var source = factory.videoSource(forScreenCast: true)
  private let square = ProbeSquare()

  private var capturer: ScreenCapturer?
  private var signaling: Signaling?
  private var peer: PeerSession?
  private var tasks: [Task<Void, Never>] = []
  private var activity: (any NSObjectProtocol)?
  private var observers: [any NSObjectProtocol] = []
  private var wasReceivingFrames = true

  private static func makeFactory() -> RTCPeerConnectionFactory {
    // Tells the browser to show each frame as soon as it is decoded instead of smoothing over
    // network jitter. `-playoutDelayHint NO` turns it off for comparison.
    if UserDefaults.standard.object(forKey: "playoutDelayHint") as? String != "NO" {
      RTCInitFieldTrialDictionary(["WebRTC-ForceSendPlayoutDelay": "min_ms:0,max_ms:0"])
    }
    return RTCPeerConnectionFactory(
      encoderFactory: H264EncoderFactory(), decoderFactory: RTCDefaultVideoDecoderFactory())
  }

  func requestPermission() {
    hasPermission = CGRequestScreenCaptureAccess()
    note("Screen Recording permission: \(hasPermission)")
  }

  func start(server: String, room: String, key: String) {
    guard !running, let base = URL(string: server), let scheme = base.scheme, let host = base.host() else {
      return note("invalid server address")
    }
    // The key travels in the URL, so only local tests may skip TLS.
    guard scheme == "https" || ["localhost", "127.0.0.1"].contains(host) else {
      return note("the server address must start with https://")
    }
    hasPermission = CGPreflightScreenCaptureAccess()
    guard hasPermission else { return requestPermission() }

    running = true
    activity = ProcessInfo.processInfo.beginActivity(
      options: [.userInitiatedAllowingIdleSystemSleep, .latencyCritical], reason: "Screen streaming")
    observeSleep()
    square.show()
    let signaling = Signaling(base: base, room: room, key: key)
    self.signaling = signaling
    tasks = [
      Task { await keepCapturing() },
      Task { await keepSignaling(signaling) },
      Task { await reportStats() },
    ]
  }

  func stop() async {
    guard running else { return }
    running = false
    tasks.forEach { $0.cancel() }
    tasks = []
    observers.forEach { NSWorkspace.shared.notificationCenter.removeObserver($0) }
    observers = []
    closePeer()
    signaling = nil
    square.hide()
    await capturer?.stop()
    capturer = nil
    if let activity { ProcessInfo.processInfo.endActivity(activity) }
    activity = nil
    note("stopped")
  }

  func change(to preset: Preset) async {
    self.preset = preset
    peer?.apply(preset)
    guard running else { return }
    // keepCapturing starts a new stream with the new preset.
    await capturer?.stop()
    capturer = nil
  }

  // MARK: Long-running tasks

  /// Restarts capture whenever it stops, so that lock and display sleep can be observed remotely.
  private func keepCapturing() async {
    while !Task.isCancelled {
      if capturer == nil {
        let preset = preset
        let capturer = ScreenCapturer(source: source) { [weak self] reason in
          Task { @MainActor in self?.captureStopped(reason) }
        }
        do {
          try await capturer.start(preset)
          if Task.isCancelled || preset != self.preset {
            await capturer.stop()
          } else {
            self.capturer = capturer
            note("capture started: \(preset.id)")
          }
        } catch {
          note("capture failed: \(error.localizedDescription)")
          try? await Task.sleep(for: .seconds(2))
        }
      }
      try? await Task.sleep(for: .milliseconds(200))
    }
  }

  private func captureStopped(_ reason: String) {
    note("capture stopped: \(reason)")
    capturer = nil
  }

  private func keepSignaling(_ signaling: Signaling) async {
    while !Task.isCancelled {
      do {
        note("signaling: connecting")
        for try await message in signaling.connect() {
          try await handle(message, signaling)
        }
      } catch {
        if Task.isCancelled { return }
        note("signaling: \(error.localizedDescription)")
      }
      try? await Task.sleep(for: .seconds(2))
    }
  }

  private func handle(_ message: SignalMessage, _ signaling: Signaling) async throws {
    switch message.type {
    case "peer-joined":
      closePeer()
      let credentials = try await signaling.credentials()
      let peer = try PeerSession(
        factory: factory, source: source, credentials: credentials,
        onCandidate: { candidate in Task { try? await signaling.send(candidate) } },
        onControl: { [weak self] in self?.handleControl($0) },
        onState: { [weak self] in self?.note("peer: \($0)") })
      self.peer = peer
      peer.apply(preset)
      try await signaling.send(peer.makeOffer())
    case "peer-left":
      note("viewer left")
      closePeer()
    default:
      try await peer?.handle(message)
    }
  }

  private func handleControl(_ data: Data) {
    let decoder = JSONDecoder()
    switch (try? decoder.decode(ControlMessage.self, from: data))?.type {
    case "ping":
      square.flash()
    case "config":
      guard let requested = try? decoder.decode(Preset.self, from: data), Preset.all.contains(requested) else {
        return note("unknown preset requested")
      }
      Task { await change(to: requested) }
    default:
      break
    }
  }

  private func reportStats() async {
    var usage = ProcessUsage()
    while !Task.isCancelled {
      try? await Task.sleep(for: .seconds(1))
      let frames = capturer?.takeFrameCount() ?? 0
      if (frames > 0) != wasReceivingFrames {
        wasReceivingFrames = frames > 0
        note(frames > 0 ? "screen frames resumed" : "no new screen frames")
      }
      let sender = await peer?.senderStats() ?? PeerSession.SenderStats()
      let position = square.position
      let stats = Stats(
        preset: preset.id, captureFps: frames, cpuPercent: (usage.cpuPercent() * 10).rounded() / 10,
        memoryMB: ProcessUsage.memoryMB().rounded(), encoder: sender.encoder,
        encodeMs: (sender.encodeMs * 100).rounded() / 100, limitation: sender.limitation,
        probe: ["x": position.x, "y": position.y])
      peer?.send(stats)
      summary = "\(stats.preset), \(frames) fps, CPU \(stats.cpuPercent)%, RAM \(Int(stats.memoryMB)) MB"
    }
  }

  // MARK: Helpers

  private func closePeer() {
    peer?.close()
    peer = nil
  }

  private func observeSleep() {
    let names: [(Notification.Name, String)] = [
      (NSWorkspace.screensDidSleepNotification, "display sleep"),
      (NSWorkspace.screensDidWakeNotification, "display wake"),
      (NSWorkspace.willSleepNotification, "system sleep"),
      (NSWorkspace.didWakeNotification, "system wake"),
      (NSWorkspace.sessionDidResignActiveNotification, "session inactive"),
      (NSWorkspace.sessionDidBecomeActiveNotification, "session active"),
    ]
    observers = names.map { name, text in
      NSWorkspace.shared.notificationCenter.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
        MainActor.assumeIsolated { self?.note(text) }
      }
    }
  }

  private func note(_ text: String) {
    log.notice("\(text, privacy: .public)")
    events.append("\(Date.now.formatted(date: .omitted, time: .standard))  \(text)")
    if events.count > 200 { events.removeFirst() }
    peer?.send(Event(text: text))
  }
}
