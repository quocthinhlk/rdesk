import Foundation
import Testing

@testable import AgentCore

/// Answers every request with the next scripted response and records the requests.
final class ScriptedHTTP: HTTPTransport, @unchecked Sendable {
  private let lock = NSLock()
  private var responses: [HTTPResponse]
  private var sent: [URLRequest] = []

  init(_ responses: HTTPResponse...) { self.responses = responses }

  var requests: [URLRequest] { lock.withLock { sent } }

  func send(_ request: URLRequest) async throws -> HTTPResponse {
    try lock.withLock {
      sent.append(request)
      guard !responses.isEmpty else { throw URLError(.notConnectedToInternet) }
      return responses.removeFirst()
    }
  }
}

@Suite struct EnrollmentClientTests {
  let endpoint: ServerEndpoint

  init() throws {
    endpoint = try ServerEndpoint("https://rdesk.example.com", allowInsecureLocalhost: false)
  }

  private func json(_ status: Int, _ body: String, headers: [String: String] = [:]) -> HTTPResponse {
    HTTPResponse(status: status, headers: headers, body: Data(body.utf8))
  }

  @Test func previewSendsTheTokenAndParsesGoTimes() async throws {
    let http = ScriptedHTTP(
      json(200, #"{"org_name":"thinh","account_masked":"t***h","expires_at":"2026-12-21T16:16:07.275456308Z"}"#))
    let preview = try await EnrollmentClient(endpoint: endpoint, http: http).preview(token: "rdt_secret")
    #expect(preview.orgName == "thinh")
    #expect(preview.accountMasked == "t***h")
    let expires = try #require(preview.expiresAt)
    #expect(abs(expires.timeIntervalSince1970 - 1_797_869_767.275) < 0.01)

    let request = try #require(http.requests.first)
    #expect(request.url?.absoluteString == "https://rdesk.example.com/v1/agent/enroll/preview")
    #expect(request.httpMethod == "POST")
    #expect(request.value(forHTTPHeaderField: "X-RDesk-Request") == "1")
    let body = try JSONDecoder().decode([String: String].self, from: try #require(request.httpBody))
    #expect(body == ["token": "rdt_secret"])
  }

  @Test func previewOfANeverExpiringToken() async throws {
    let http = ScriptedHTTP(json(200, #"{"org_name":"o","account_masked":"a***b","expires_at":null}"#))
    let preview = try await EnrollmentClient(endpoint: endpoint, http: http).preview(token: "rdt_x")
    #expect(preview.expiresAt == nil)
  }

  @Test func mapsProblems() async {
    let cases: [(HTTPResponse, EnrollmentError)] = [
      (json(404, #"{"code":"token_invalid","status":404}"#), .tokenInvalid),
      (json(429, #"{"code":"rate_limited"}"#, headers: ["retry-after": "17"]), .rateLimited(retryAfterSeconds: 17)),
      (json(400, #"{"code":"invalid_request"}"#), .rejected(code: "invalid_request")),
      (json(400, "not json"), .rejected(code: "status_400")),
      (json(502, ""), .server(status: 502)),
      (json(200, #"{"unexpected":true}"#), .malformedResponse),
    ]
    for (response, expected) in cases {
      let client = EnrollmentClient(endpoint: endpoint, http: ScriptedHTTP(response))
      await #expect(throws: expected) { try await client.preview(token: "rdt_x") }
    }
  }

  @Test func enrollSendsTheKeyAndReadsTheDevice() async throws {
    let id = UUID()
    let http = ScriptedHTTP(json(201, #"{"device_id":"\#(id.uuidString.lowercased())","status":"pending"}"#))
    let result = try await EnrollmentClient(endpoint: endpoint, http: http).enroll(
      EnrollmentRequest(
        token: "rdt_t", publicKeySPKI: Data([1, 2, 3]), deviceName: "MacBook", osVersion: "26.4",
        agentVersion: "0.1.0"))
    #expect(result == EnrollmentResult(deviceID: id, status: .pending))
    let request = try #require(http.requests.first)
    #expect(request.url?.path == "/v1/agent/enroll")
    let body = try JSONDecoder().decode([String: String].self, from: try #require(request.httpBody))
    #expect(
      body == [
        "token": "rdt_t", "public_key": "AQID", "key_alg": "ecdsa-p256", "device_name": "MacBook",
        "platform": "macos", "os_version": "26.4", "agent_version": "0.1.0",
      ])
  }
}
