import Foundation
import RDProto

/// A session the server asks the agent to take (docs/PROTOCOL.md §2.4).
public struct SessionRequestInfo: Sendable, Equatable {
  public let sessionID: String
  public let viewerUserAgent: String
  public let iceServers: [IceServerConfig]
  public let preset: Rdesk_V1_QualityPreset

  public init(
    sessionID: String, viewerUserAgent: String, iceServers: [IceServerConfig] = [],
    preset: Rdesk_V1_QualityPreset = .unspecified
  ) {
    self.sessionID = sessionID
    self.viewerUserAgent = viewerUserAgent
    self.iceServers = iceServers
    self.preset = preset
  }

  init(_ request: Rdesk_V1_SessionRequest) {
    self.init(
      sessionID: request.sessionID, viewerUserAgent: request.viewerUserAgent,
      iceServers: request.iceServers.map {
        IceServerConfig(urls: $0.urls, username: $0.username, credential: $0.credential)
      }, preset: request.requestedPreset)
  }
}

/// A STUN or TURN server, as in the browser's RTCIceServer.
public struct IceServerConfig: Sendable, Equatable {
  public let urls: [String]
  public let username: String
  public let credential: String

  public init(urls: [String], username: String = "", credential: String = "") {
    self.urls = urls
    self.username = username
    self.credential = credential
  }
}

/// Resolution, frame rate and bitrate for one QualityPreset (ADR-0012).
public struct VideoPreset: Sendable, Equatable {
  /// Longest side in pixels; 0 keeps the display's native resolution.
  public let maxSide: Int
  public let fps: Int
  public let maxBitrateKbps: Int

  public init(maxSide: Int, fps: Int, maxBitrateKbps: Int) {
    self.maxSide = maxSide
    self.fps = fps
    self.maxBitrateKbps = maxBitrateKbps
  }

  public static let smooth = VideoPreset(maxSide: 1280, fps: 30, maxBitrateKbps: 4000)
  public static let balanced = VideoPreset(maxSide: 1920, fps: 60, maxBitrateKbps: 12000)
  public static let sharp = VideoPreset(maxSide: 0, fps: 30, maxBitrateKbps: 15000)

  /// Unknown and unspecified presets use the default, Balanced.
  public init(_ preset: Rdesk_V1_QualityPreset) {
    switch preset {
    case .smooth: self = .smooth
    case .sharp: self = .sharp
    default: self = .balanced
    }
  }
}

/// The six DataChannels, in creation order, with their delivery (CLAUDE.md §6).
public enum DataChannelLabel: String, Sendable, CaseIterable {
  case inputMotion = "input-motion"
  case input
  case cursor
  case clipboard
  case file
  case control

  public var ordered: Bool { self != .inputMotion && self != .cursor }
  /// nil: reliable. 0: never retransmitted.
  public var maxRetransmits: Int? { ordered ? nil : 0 }
}

public struct IceCandidateInfo: Sendable, Equatable {
  public let candidate: String
  public let sdpMid: String
  public let sdpMLineIndex: Int32

  public init(candidate: String, sdpMid: String, sdpMLineIndex: Int32) {
    self.candidate = candidate
    self.sdpMid = sdpMid
    self.sdpMLineIndex = sdpMLineIndex
  }
}

public enum PeerState: Sendable, Equatable {
  case new, connecting, connected, disconnected, failed, closed
}

/// What a peer connection reports. Delivered in order on `SessionMedia.events`.
public enum PeerEvent: Sendable, Equatable {
  case localCandidate(IceCandidateInfo)
  case state(PeerState)
  case channelOpen(DataChannelLabel)
  case channelMessage(DataChannelLabel, Data)
}

/// Numbers for StatsReport.
public struct MediaStats: Sendable, Equatable {
  public var captureFps: Float
  public var encodeMsAvg: Float
  public var targetBitrateKbps: UInt32
  public var width: UInt32
  public var height: UInt32

  public init(
    captureFps: Float = 0, encodeMsAvg: Float = 0, targetBitrateKbps: UInt32 = 0, width: UInt32 = 0, height: UInt32 = 0
  ) {
    self.captureFps = captureFps
    self.encodeMsAvg = encodeMsAvg
    self.targetBitrateKbps = targetBitrateKbps
    self.width = width
    self.height = height
  }
}

/// The media of one session: a WebRTC peer connection that sends the captured screen as a video
/// track and carries the six DataChannels. The helper builds it from the Capture and Media packages.
public protocol SessionMedia: Sendable {
  var events: AsyncStream<PeerEvent> { get }
  /// Creates and applies a local offer; returns its SDP.
  func createOffer(iceRestart: Bool) async throws -> String
  func setRemoteAnswer(_ sdp: String) async throws
  func addRemoteCandidate(_ candidate: IceCandidateInfo) async throws
  /// Sends one message if the channel is open.
  @discardableResult func send(_ data: Data, on channel: DataChannelLabel) async -> Bool
  func apply(_ preset: VideoPreset) async
  /// How the selected ICE candidate pair carries the media.
  func connectionType() async -> Rdesk_V1_ConnectionType
  func stats() async -> MediaStats
  /// Stops capture and closes the peer connection; `events` finishes.
  func close() async
}

public protocol SessionMediaFactory: Sendable {
  func make(iceServers: [IceServerConfig], preset: VideoPreset) async throws -> any SessionMedia
}

/// Posts the viewer's mouse and keyboard events on the Mac.
public protocol InputInjector: Sendable {
  func handle(_ event: Rdesk_V1_InputEvent) async
  /// Releases every key and button this injector holds down.
  func releaseAll() async
}

/// The Mac's clipboard, plain text only (docs/PROTOCOL.md §2.8). Its content is never logged.
public protocol ClipboardAccess: Sendable {
  /// Changes whenever anything is copied on the Mac.
  func changeCount() async -> Int
  /// The plain text on the clipboard; nil when there is none, or when a password manager marked it
  /// concealed or transient.
  func readText() async -> String?
  func writeText(_ text: String) async
}

public enum ClipboardLimits {
  /// Largest clipboard text either side sends, in UTF-8 bytes (docs/PROTOCOL.md §2.8).
  public static let maxBytes = 60 * 1024
}

/// What the Mac's UI shows about sessions.
public enum SessionEvent: Sendable, Equatable {
  case started(sessionID: String, viewer: String)
  case connected(sessionID: String, type: Rdesk_V1_ConnectionType)
  case ended(sessionID: String, reason: Rdesk_V1_SessionEndReason)
}

extension SessionEndCause {
  public init(_ reason: Rdesk_V1_SessionEndReason) {
    switch reason {
    case .userDisconnect: self = .viewerDisconnected
    case .agentDisconnect: self = .endedOnMac
    case .takenOver: self = .takenOver
    case .agentTimeout, .iceFailed: self = .connectionFailed
    case .viewerLost: self = .viewerLost
    case .agentLost: self = .serverLost
    case .maxDuration: self = .maxDuration
    case .deviceRevoked: self = .revoked
    case .serverShutdown: self = .serverShutdown
    default: self = .error
    }
  }
}

extension SessionConnection {
  public init(_ type: Rdesk_V1_ConnectionType) {
    switch type {
    case .relayUdp, .relayTcp, .relayTls: self = .relay
    default: self = .direct
    }
  }
}
