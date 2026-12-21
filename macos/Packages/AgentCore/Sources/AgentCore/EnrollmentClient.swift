import Foundation

/// What the token says before it is used: shown to the user to confirm (docs/PROTOCOL.md §2.1).
public struct EnrollmentPreview: Sendable, Equatable, Codable {
  public let orgName: String
  public let accountMasked: String
  /// When the Mac's access ends (ADR-0016); nil for a token that never expires.
  public let expiresAt: Date?

  public init(orgName: String, accountMasked: String, expiresAt: Date?) {
    self.orgName = orgName
    self.accountMasked = accountMasked
    self.expiresAt = expiresAt
  }
}

public enum DeviceStatus: String, Sendable, Codable {
  case active
  /// The token required approval by an administrator.
  case pending
}

public struct EnrollmentResult: Sendable, Equatable, Codable {
  public let deviceID: UUID
  public let status: DeviceStatus
}

public struct EnrollmentRequest: Sendable {
  public let token: String
  public let publicKeySPKI: Data
  public let deviceName: String
  public let osVersion: String
  public let agentVersion: String

  public init(token: String, publicKeySPKI: Data, deviceName: String, osVersion: String, agentVersion: String) {
    self.token = token
    self.publicKeySPKI = publicKeySPKI
    self.deviceName = deviceName
    self.osVersion = osVersion
    self.agentVersion = agentVersion
  }
}

public enum EnrollmentError: Error, Equatable, Sendable {
  /// Unknown, revoked, expired or used up: the server does not say which (docs/PROTOCOL.md §2.1).
  case tokenInvalid
  case rateLimited(retryAfterSeconds: Int?)
  /// 400 with the problem's code, for example `invalid_request`.
  case rejected(code: String)
  case server(status: Int)
  case malformedResponse
}

/// `POST /v1/agent/enroll/preview` and `POST /v1/agent/enroll`.
public struct EnrollmentClient: Sendable {
  private let endpoint: ServerEndpoint
  private let http: any HTTPTransport

  public init(endpoint: ServerEndpoint, http: any HTTPTransport) {
    self.endpoint = endpoint
    self.http = http
  }

  public func preview(token: String) async throws -> EnrollmentPreview {
    let response = try await post("/v1/agent/enroll/preview", body: ["token": token])
    guard response.status == 200 else { throw Self.error(for: response) }
    guard let wire = try? Self.decoder.decode(PreviewWire.self, from: response.body) else {
      throw EnrollmentError.malformedResponse
    }
    return EnrollmentPreview(orgName: wire.orgName, accountMasked: wire.accountMasked, expiresAt: wire.expiresAt)
  }

  public func enroll(_ request: EnrollmentRequest) async throws -> EnrollmentResult {
    let body = [
      "token": request.token,
      "public_key": request.publicKeySPKI.base64EncodedString(),
      "key_alg": "ecdsa-p256",
      "device_name": request.deviceName,
      "platform": "macos",
      "os_version": request.osVersion,
      "agent_version": request.agentVersion,
    ]
    let response = try await post("/v1/agent/enroll", body: body)
    guard response.status == 201 || response.status == 200 else { throw Self.error(for: response) }
    guard let wire = try? Self.decoder.decode(ResultWire.self, from: response.body),
      let id = UUID(uuidString: wire.deviceId), let status = DeviceStatus(rawValue: wire.status)
    else { throw EnrollmentError.malformedResponse }
    return EnrollmentResult(deviceID: id, status: status)
  }

  private func post(_ path: String, body: [String: String]) async throws -> HTTPResponse {
    var request = URLRequest(url: endpoint.url(path))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.setValue(ServerEndpoint.requestHeader.value, forHTTPHeaderField: ServerEndpoint.requestHeader.name)
    request.httpBody = try JSONEncoder().encode(body)
    request.timeoutInterval = 20
    return try await http.send(request)
  }

  static func error(for response: HTTPResponse) -> EnrollmentError {
    let code = (try? JSONDecoder().decode(ProblemWire.self, from: response.body))?.code ?? ""
    switch response.status {
    case 404 where code == "token_invalid" || code.isEmpty:
      return .tokenInvalid
    case 429:
      return .rateLimited(retryAfterSeconds: response.header("Retry-After").flatMap { Int($0) })
    case 400..<500:
      return .rejected(code: code.isEmpty ? "status_\(response.status)" : code)
    default:
      return .server(status: response.status)
    }
  }

  private static let decoder: JSONDecoder = {
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    decoder.dateDecodingStrategy = .custom { decoder in
      let text = try decoder.singleValueContainer().decode(String.self)
      if let date = ISO8601.parse(text) { return date }
      throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "not a date-time"))
    }
    return decoder
  }()

  private struct PreviewWire: Decodable {
    let orgName: String
    let accountMasked: String
    let expiresAt: Date?
  }

  private struct ResultWire: Decodable {
    let deviceId: String
    let status: String
  }

  private struct ProblemWire: Decodable {
    let code: String?
  }
}

/// RFC 3339 date-times as Go writes them: with or without fractional seconds.
enum ISO8601 {
  static func parse(_ text: String) -> Date? {
    if let date = try? Date(text, strategy: .iso8601) { return date }
    let fractional = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
    return try? fractional.parse(text)
  }
}
