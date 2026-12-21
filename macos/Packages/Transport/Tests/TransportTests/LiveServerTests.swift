import AgentCore
import CryptoKit
import DeviceIdentity
import Foundation
import Testing

@testable import Transport

/// Runs the Mac agent's real code against a running server: `task e2e:up`, then
/// `RDESK_LIVE_SERVER=http://localhost:8080 swift test --package-path macos/Packages/Transport`.
/// Signs in as the e2e user (deploy/scripts/e2e-up.sh), creates an access token on the web API, enrolls with a
/// Secure Enclave key, comes online, then revokes the token and expects the agent to be revoked (ADR-0016).
@Suite(.enabled(if: LiveServer.url != nil), .timeLimit(.minutes(2)))
struct LiveServerTests {
  @Test func enrollConnectAndLoseAccessWhenTheTokenIsRevoked() async throws {
    let live = try LiveServer()
    let web = try await live.signIn()
    let created = try await web.json("POST", "/v1/tokens", body: ["label": "swift live test", "duration": "1h"])
    let token = try #require(created["token"] as? String)
    let tokenID = try #require((created["info"] as? [String: Any])?["id"] as? String)

    let client = EnrollmentClient(endpoint: live.endpoint, http: URLSessionHTTPTransport())
    let preview = try await client.preview(token: token)
    #expect(preview.accountMasked.contains("*"))
    #expect(preview.expiresAt != nil)

    let store = DeviceKeyStore(
      item: KeychainItem(
        service: "io.github.quocthinhlk.rdesk.tests.\(UUID().uuidString)", account: "device-key", label: "RDesk live"))
    defer { try? store.delete() }
    let key = try store.create()
    let enrolled = try await client.enroll(
      EnrollmentRequest(
        token: token, publicKeySPKI: key.publicKeySPKI, deviceName: "Swift live test", osVersion: "test",
        agentVersion: "0.0.0-live"))
    #expect(enrolled.status == .active)
    await #expect(throws: EnrollmentError.tokenInvalid) { try await client.preview(token: token) }

    let statuses = StatusLog()
    let connection = AgentConnection(
      endpoint: live.endpoint, identity: AgentIdentity(deviceID: enrolled.deviceID, signer: key),
      info: AgentInfo(agentVersion: "0.0.0-live", osVersion: "test"), dialer: URLSessionWebSocketDialer(),
      handlers: AgentHandlers(status: { statuses.append($0) }, sessionRequest: { _ in .error }))
    await connection.start()
    #expect(await statuses.wait(for: .online(deviceName: "Swift live test")))

    let devices = try await web.jsonArray("GET", "/v1/devices")
    let device = try #require(devices.first { $0["id"] as? String == enrolled.deviceID.uuidString.lowercased() })
    #expect(device["access_expires_at"] is String)

    _ = try await web.request("DELETE", "/v1/tokens/\(tokenID)")
    #expect(await statuses.wait(for: .revoked))
    await connection.stop()
  }
}

final class StatusLog: @unchecked Sendable {
  private let lock = NSLock()
  private var items: [ConnectionStatus] = []

  func append(_ status: ConnectionStatus) { lock.withLock { items.append(status) } }

  func wait(for status: ConnectionStatus, seconds: Double = 15) async -> Bool {
    let deadline = Date().addingTimeInterval(seconds)
    while Date() < deadline {
      if lock.withLock({ items.contains(status) }) { return true }
      try? await Task.sleep(for: .milliseconds(50))
    }
    return false
  }
}

struct LiveServer {
  static var url: String? { ProcessInfo.processInfo.environment["RDESK_LIVE_SERVER"] }

  let endpoint: ServerEndpoint
  let env = ProcessInfo.processInfo.environment

  init() throws {
    endpoint = try ServerEndpoint(Self.url ?? "", allowInsecureLocalhost: true)
  }

  /// Password + TOTP sign-in of the e2e user. A TOTP step already used (by Playwright, say) is refused:
  /// then it waits for the next step.
  func signIn() async throws -> WebClient {
    let username = env["E2E_USERNAME"] ?? "e2e"
    let password = env["E2E_PASSWORD"] ?? "e2e-password-0123456789"
    let secret = env["E2E_TOTP_SECRET"] ?? "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
    for _ in 0..<3 {
      let web = WebClient(endpoint: endpoint)
      _ = try await web.request("POST", "/v1/auth/login", body: ["username": username, "password": password])
      let code = TOTP.code(secret: secret, at: Date())
      let response = try await web.request("POST", "/v1/auth/totp", body: ["code": code], allowFailure: true)
      if response.status == 200 { return web }
      let step = Date().timeIntervalSince1970.truncatingRemainder(dividingBy: 30)
      try await Task.sleep(for: .seconds(31 - step))
    }
    throw TestFailure("could not sign in as the e2e user")
  }
}

struct TestFailure: Error {
  let message: String
  init(_ message: String) { self.message = message }
}

/// The browser's REST calls, with the session cookie carried by hand (it is `Secure`, the dev server is http).
final class WebClient: @unchecked Sendable {
  let endpoint: ServerEndpoint
  private var cookie: String?

  init(endpoint: ServerEndpoint) { self.endpoint = endpoint }

  @discardableResult
  func request(
    _ method: String, _ path: String, body: [String: String]? = nil, allowFailure: Bool = false
  ) async throws -> HTTPResponse {
    var request = URLRequest(url: endpoint.url(path))
    request.httpMethod = method
    request.setValue("1", forHTTPHeaderField: "X-RDesk-Request")
    if let cookie { request.setValue(cookie, forHTTPHeaderField: "Cookie") }
    if let body {
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = try JSONEncoder().encode(body)
    }
    let response = try await URLSessionHTTPTransport().send(request)
    if let setCookie = response.header("Set-Cookie"), let pair = setCookie.split(separator: ";").first,
      pair.contains("=")
    {
      cookie = String(pair)
    }
    if !allowFailure, !(200..<300).contains(response.status) {
      throw TestFailure("\(method) \(path): \(response.status)")
    }
    return response
  }

  func json(_ method: String, _ path: String, body: [String: String]) async throws -> [String: Any] {
    let response = try await request(method, path, body: body)
    return try #require(try JSONSerialization.jsonObject(with: response.body) as? [String: Any])
  }

  func jsonArray(_ method: String, _ path: String) async throws -> [[String: Any]] {
    let response = try await request(method, path)
    return try #require(try JSONSerialization.jsonObject(with: response.body) as? [[String: Any]])
  }
}

/// RFC 6238 with SHA-1, 6 digits, 30-second steps, like the server.
enum TOTP {
  static func code(secret: String, at date: Date) -> String {
    let key = SymmetricKey(data: base32(secret))
    var counter = UInt64(date.timeIntervalSince1970 / 30).bigEndian
    let mac = Array(HMAC<Insecure.SHA1>.authenticationCode(for: Data(bytes: &counter, count: 8), using: key))
    let offset = Int(mac[19] & 0x0f)
    let value =
      (UInt32(mac[offset] & 0x7f) << 24) | (UInt32(mac[offset + 1]) << 16) | (UInt32(mac[offset + 2]) << 8)
      | UInt32(mac[offset + 3])
    return String(format: "%06d", value % 1_000_000)
  }

  static func base32(_ text: String) -> Data {
    let alphabet = Array("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567")
    var bits = 0
    var buffer = 0
    var out = Data()
    for char in text.uppercased() where char != "=" {
      guard let index = alphabet.firstIndex(of: char) else { continue }
      buffer = (buffer << 5) | index
      bits += 5
      if bits >= 8 {
        out.append(UInt8((buffer >> (bits - 8)) & 0xff))
        bits -= 8
      }
    }
    return out
  }
}

@Suite struct TOTPTests {
  /// RFC 6238 appendix B, SHA-1 secret "12345678901234567890", truncated to 6 digits.
  @Test func matchesTheRFCVector() {
    let secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    #expect(TOTP.code(secret: secret, at: Date(timeIntervalSince1970: 59)) == "287082")
    #expect(TOTP.code(secret: secret, at: Date(timeIntervalSince1970: 1_111_111_109)) == "081804")
  }
}
