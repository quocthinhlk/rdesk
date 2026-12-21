import Foundation

/// The LaunchAgent that runs RDeskSessionHelper (macos/LaunchAgents). Label and Mach service share one name.
public enum HelperService {
  public static let machServiceName = "io.github.quocthinhlk.rdesk.sessionhelper"
  /// The plist inside RDesk.app/Contents/Library/LaunchAgents, as SMAppService.agent(plistName:) wants it.
  public static let plistName = "io.github.quocthinhlk.rdesk.sessionhelper.plist"
  /// Bundle identifier of the app; the helper accepts XPC connections from it only.
  public static let appIdentifier = "io.github.quocthinhlk.rdesk.app"
  public static let helperIdentifier = "io.github.quocthinhlk.rdesk.session-helper"
}

/// Calls from RDesk.app to the helper. Values travel as JSON (`XPCCodec`) so that both sides share Codable types.
/// Every reply carries a `HelperReply`.
@objc public protocol HelperXPC {
  /// Reply: `HelperReply<HelperState>`.
  func fetchState(reply: @escaping @Sendable (Data) -> Void)
  /// Reply: `HelperReply<EnrollmentPreview>`. Does not use the token up.
  func previewToken(_ token: String, serverURL: String, reply: @escaping @Sendable (Data) -> Void)
  /// Creates a new device key, enrolls and connects. Reply: `HelperReply<HelperState>`.
  func enroll(token: String, serverURL: String, deviceName: String, reply: @escaping @Sendable (Data) -> Void)
  /// Forgets the device on this Mac: disconnects, deletes the key and the device ID. Reply: `HelperReply<HelperState>`.
  func unenroll(reply: @escaping @Sendable (Data) -> Void)
  /// Reply: `HelperReply<HelperState>`.
  func setKeepAwake(_ on: Bool, reply: @escaping @Sendable (Data) -> Void)
  /// Connects again at once (after 4409, or when the user asks). Reply: `HelperReply<HelperState>`.
  func reconnect(reply: @escaping @Sendable (Data) -> Void)
  /// Asks macOS for a permission on behalf of the helper (`PermissionKind.rawValue`). Reply: `HelperReply<HelperState>`.
  func requestPermission(_ permission: String, reply: @escaping @Sendable (Data) -> Void)
  /// Ends the running control session from the Mac (CLAUDE.md §7.9). Reply: `HelperReply<HelperState>`.
  func endSession(reply: @escaping @Sendable (Data) -> Void)
  /// Disconnects and exits; launchd does not restart a clean exit. Reply: `HelperReply<HelperState>`.
  func shutdown(reply: @escaping @Sendable (Data) -> Void)
}

/// Calls from the helper to the app, while the app is connected. Data: `HelperEvent`.
@objc public protocol AppXPC {
  func helperEvent(_ data: Data)
}

public enum KeyKind: String, Codable, Sendable {
  case secureEnclave
  /// A P-256 key in the Keychain, when the Secure Enclave is not available (ADR-0013).
  case software
}

public enum PermissionKind: String, Codable, Sendable, CaseIterable {
  case screenRecording
  case accessibility
}

/// The device this Mac enrolled as. Stored by the helper; the private key stays in the Keychain.
public struct EnrollmentRecord: Codable, Sendable, Equatable {
  public let deviceID: UUID
  public let serverURL: String
  public let orgName: String
  public let accountMasked: String
  /// When the access ends (ADR-0016); nil when it never does.
  public let accessExpiresAt: Date?
  public let status: DeviceStatus
  public let enrolledAt: Date
  public let keyKind: KeyKind

  public init(
    deviceID: UUID, serverURL: String, orgName: String, accountMasked: String, accessExpiresAt: Date?,
    status: DeviceStatus, enrolledAt: Date, keyKind: KeyKind
  ) {
    self.deviceID = deviceID
    self.serverURL = serverURL
    self.orgName = orgName
    self.accountMasked = accountMasked
    self.accessExpiresAt = accessExpiresAt
    self.status = status
    self.enrolledAt = enrolledAt
    self.keyKind = keyKind
  }
}

/// The control session running on this Mac.
public struct ActiveSessionInfo: Codable, Sendable, Equatable {
  public let sessionID: String
  public let viewerUserAgent: String
  public let startedAt: Date
  /// How the media travels, once connected.
  public var connection: SessionConnection?

  public init(sessionID: String, viewerUserAgent: String, startedAt: Date, connection: SessionConnection? = nil) {
    self.sessionID = sessionID
    self.viewerUserAgent = viewerUserAgent
    self.startedAt = startedAt
    self.connection = connection
  }
}

public enum SessionConnection: String, Codable, Sendable {
  case direct
  case relay
}

/// Why a session ended, as the app explains it.
public enum SessionEndCause: String, Codable, Sendable {
  case viewerDisconnected
  case endedOnMac
  case takenOver
  case connectionFailed
  case viewerLost
  case serverLost
  case maxDuration
  case revoked
  case serverShutdown
  case error
}

public struct HelperState: Codable, Sendable, Equatable {
  public var enrollment: EnrollmentRecord?
  public var connection: ConnectionStatus
  public var permissionsMissing: [PermissionKind]
  public var keepAwake: Bool
  public var helperVersion: String
  /// The last device was revoked or expired: the app asks for a new token.
  public var lastRevokedAt: Date?
  /// Shown in the menu bar for as long as it runs (CLAUDE.md §7.9).
  public var activeSession: ActiveSessionInfo?

  public init(
    enrollment: EnrollmentRecord?, connection: ConnectionStatus, permissionsMissing: [PermissionKind],
    keepAwake: Bool, helperVersion: String, lastRevokedAt: Date?, activeSession: ActiveSessionInfo? = nil
  ) {
    self.enrollment = enrollment
    self.connection = connection
    self.permissionsMissing = permissionsMissing
    self.keepAwake = keepAwake
    self.helperVersion = helperVersion
    self.lastRevokedAt = lastRevokedAt
    self.activeSession = activeSession
  }
}

public enum HelperEvent: Codable, Sendable, Equatable {
  case state(HelperState)
  /// A viewer asked for a session that the agent declined (a permission is missing).
  case sessionDeclined(viewerUserAgent: String)
  /// A viewer started controlling this Mac.
  case sessionStarted(viewerUserAgent: String)
  case sessionEnded(cause: SessionEndCause)
  /// The device was revoked or its access expired.
  case revoked
}

/// A stable error code; the app turns it into a message.
public struct HelperError: Error, Codable, Sendable, Equatable {
  public let code: Code

  public enum Code: String, Codable, Sendable {
    case tokenInvalid
    case rateLimited
    case serverURLInvalid
    case network
    case server
    case rejected
    case alreadyEnrolled
    case keyUnavailable
    case notEnrolled
    /// The app could not reach the helper over XPC.
    case helperUnavailable
    case internalError
  }

  public init(_ code: Code) { self.code = code }
}

public struct HelperReply<Value: Codable & Sendable>: Codable, Sendable {
  public let value: Value?
  public let error: HelperError?

  public static func success(_ value: Value) -> HelperReply { HelperReply(value: value, error: nil) }
  public static func failure(_ error: HelperError) -> HelperReply { HelperReply(value: nil, error: error) }

  public func get() throws -> Value {
    if let value { return value }
    throw error ?? HelperError(.internalError)
  }
}

/// JSON with ISO 8601 dates, used on both sides of XPC and for the helper's state file.
public enum XPCCodec {
  public static func encode<T: Encodable>(_ value: T) -> Data {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    encoder.outputFormatting = [.sortedKeys]
    return (try? encoder.encode(value)) ?? Data()
  }

  public static func decode<T: Decodable>(_ type: T.Type, from data: Data) throws -> T {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    return try decoder.decode(type, from: data)
  }
}
