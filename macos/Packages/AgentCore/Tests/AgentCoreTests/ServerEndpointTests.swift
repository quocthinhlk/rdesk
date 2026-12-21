import CryptoKit
import Foundation
import Testing

@testable import AgentCore

@Suite struct ServerEndpointTests {
  @Test func acceptsHTTPSAndNormalizes() throws {
    let endpoint = try ServerEndpoint("  HTTPS://RDesk.Example.com/  ", allowInsecureLocalhost: false)
    #expect(endpoint.baseURL.absoluteString == "https://rdesk.example.com")
    #expect(endpoint.url("/v1/agent/enroll").absoluteString == "https://rdesk.example.com/v1/agent/enroll")
    #expect(endpoint.agentWebSocketURL.absoluteString == "wss://rdesk.example.com/v1/agent/ws")
  }

  @Test func keepsAPathPrefixAndPort() throws {
    let endpoint = try ServerEndpoint("https://example.com:8443/rdesk/", allowInsecureLocalhost: false)
    #expect(endpoint.agentWebSocketURL.absoluteString == "wss://example.com:8443/rdesk/v1/agent/ws")
  }

  @Test(arguments: ["http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080"])
  func allowsInsecureLoopbackOnlyWhenAsked(text: String) throws {
    #expect(throws: ServerEndpoint.ValidationError.insecure) {
      try ServerEndpoint(text, allowInsecureLocalhost: false)
    }
    let endpoint = try ServerEndpoint(text, allowInsecureLocalhost: true)
    #expect(endpoint.agentWebSocketURL.scheme == "ws")
  }

  @Test func neverAllowsInsecureRemoteHosts() {
    #expect(throws: ServerEndpoint.ValidationError.insecure) {
      try ServerEndpoint("http://rdesk.example.com", allowInsecureLocalhost: true)
    }
    #expect(throws: ServerEndpoint.ValidationError.insecure) {
      try ServerEndpoint("http://localhost.example.com", allowInsecureLocalhost: true)
    }
  }

  @Test(arguments: [
    ("ftp://example.com", ServerEndpoint.ValidationError.unsupportedScheme),
    ("wss://example.com", .unsupportedScheme),
    ("example.com", .malformed),
    ("", .malformed),
    ("https://user:pw@example.com", .unexpectedParts),
    ("https://example.com/?a=1", .unexpectedParts),
    ("https://example.com/#x", .unexpectedParts),
  ])
  func rejectsOtherAddresses(text: String, error: ServerEndpoint.ValidationError) {
    #expect(throws: error) { try ServerEndpoint(text, allowInsecureLocalhost: true) }
  }
}

@Suite struct BackoffTests {
  @Test func doublesUpToSixtySeconds() {
    var backoff = Backoff()
    let delays = (0..<9).map { _ in backoff.next(random: 0.5) }
    #expect(delays == [1, 2, 4, 8, 16, 32, 60, 60, 60])
  }

  @Test func addsTwentyPercentJitter() {
    var low = Backoff()
    var high = Backoff()
    #expect(abs(low.next(random: 0) - 0.8) < 1e-9)
    #expect(abs(high.next(random: 1) - 1.2) < 1e-9)
  }

  @Test func resetStartsOver() {
    var backoff = Backoff()
    _ = backoff.next(random: 0.5)
    _ = backoff.next(random: 0.5)
    backoff.reset()
    #expect(backoff.next(random: 0.5) == 1)
  }
}

@Suite struct ReconnectPolicyTests {
  @Test func followsTheCloseCodes() {
    #expect(ReconnectPolicy.after(closeCode: 4403, revokedFrame: true) == .revoked)
    #expect(ReconnectPolicy.after(closeCode: nil, revokedFrame: true) == .revoked)
    #expect(ReconnectPolicy.after(closeCode: 4403, revokedFrame: false) == .awaitingApproval(seconds: 60))
    #expect(ReconnectPolicy.after(closeCode: 4409, revokedFrame: false) == .replaced)
    #expect(ReconnectPolicy.after(closeCode: 4429, revokedFrame: false) == .retryAfter(seconds: 30))
    for code in [nil, 1000, 1001, 1006, 1008, 1011, 4400, 4401] {
      #expect(ReconnectPolicy.after(closeCode: code, revokedFrame: false) == .retry)
    }
  }
}

@Suite struct AgentAuthTests {
  /// The same vectors as the server's tests (server/testdata/p256_vectors.json).
  @Test func buildsTheSignedMessageOfTheVectors() throws {
    let vectors = try TestVectors.load()
    #expect(!vectors.isEmpty)
    for vector in vectors {
      let nonce = try #require(Data(hex: vector.nonceHex))
      let id = try #require(UUID(uuidString: vector.deviceId))
      let message = AgentAuth.message(nonce: nonce, deviceID: id)
      if vector.name == "invalid-uppercase-device-id" {
        #expect(message != Data(hex: vector.messageHex), "the device ID is signed in lowercase")
      } else if vector.valid {
        #expect(message == Data(hex: vector.messageHex), "\(vector.name)")
      }
    }
  }

  /// CryptoKit accepts exactly the signatures the server accepts.
  @Test func verifiesTheVectorsLikeTheServer() throws {
    for vector in try TestVectors.load() {
      let key = try P256.Signing.PublicKey(
        derRepresentation: try #require(Data(base64Encoded: vector.publicKeySpkiB64)))
      let message = try #require(Data(hex: vector.messageHex))
      let der = try #require(Data(base64Encoded: vector.signatureDerB64))
      let valid = (try? P256.Signing.ECDSASignature(derRepresentation: der)).map {
        key.isValidSignature($0, for: message)
      }
      #expect((valid ?? false) == vector.valid, "\(vector.name)")
    }
  }
}

@Suite struct XPCCodecTests {
  @Test func roundTripsTheHelperState() throws {
    let record = EnrollmentRecord(
      deviceID: UUID(), serverURL: "https://rdesk.example.com", orgName: "thinh", accountMasked: "t***h",
      accessExpiresAt: Date(timeIntervalSince1970: 1_800_000_000), status: .active,
      enrolledAt: Date(timeIntervalSince1970: 1_700_000_000), keyKind: .secureEnclave)
    let states: [ConnectionStatus] = [
      .idle, .connecting, .online(deviceName: "Mac"),
      .waiting(retryAt: Date(timeIntervalSince1970: 5), closeCode: 4401),
      .waiting(retryAt: Date(timeIntervalSince1970: 5), closeCode: nil),
      .awaitingApproval(retryAt: Date(timeIntervalSince1970: 9)),
      .asleep, .revoked, .replaced,
    ]
    for connection in states {
      let state = HelperState(
        enrollment: record, connection: connection, permissionsMissing: [.accessibility], keepAwake: true,
        helperVersion: "0.1.0 (1)", lastRevokedAt: nil)
      let reply = HelperReply.success(state)
      let decoded = try XPCCodec.decode(HelperReply<HelperState>.self, from: XPCCodec.encode(reply))
      #expect(try decoded.get() == state)
    }
    let session = ActiveSessionInfo(
      sessionID: "s-1", viewerUserAgent: "Edge 143", startedAt: Date(timeIntervalSince1970: 1_700_000_100),
      connection: .relay)
    let busy = HelperState(
      enrollment: record, connection: .online(deviceName: "Mac"), permissionsMissing: [], keepAwake: true,
      helperVersion: "0.1.0 (1)", lastRevokedAt: nil, activeSession: session)
    #expect(try XPCCodec.decode(HelperState.self, from: XPCCodec.encode(busy)) == busy)
    for event in [HelperEvent.sessionStarted(viewerUserAgent: "Edge"), .sessionEnded(cause: .takenOver)] {
      #expect(try XPCCodec.decode(HelperEvent.self, from: XPCCodec.encode(event)) == event)
    }
    #expect(SessionEndCause(.iceFailed) == .connectionFailed)
    #expect(SessionConnection(.relayTls) == .relay)

    let failure = HelperReply<HelperState>.failure(HelperError(.tokenInvalid))
    let decoded = try XPCCodec.decode(HelperReply<HelperState>.self, from: XPCCodec.encode(failure))
    #expect(throws: HelperError(.tokenInvalid)) { try decoded.get() }
  }
}

@Suite struct CodeSigningTests {
  @Test func requiresTheSameTeam() {
    #expect(
      CodeSigning.peerRequirement(identifier: "io.example.app", teamID: "ABCDE12345", allowAdHoc: false)
        == "anchor apple generic and identifier \"io.example.app\" and certificate leaf[subject.OU] = \"ABCDE12345\"")
  }

  @Test func adHocOnlyWhenAllowed() {
    #expect(CodeSigning.peerRequirement(identifier: "io.example.app", teamID: nil, allowAdHoc: false) == nil)
    #expect(
      CodeSigning.peerRequirement(identifier: "io.example.app", teamID: nil, allowAdHoc: true)
        == "identifier \"io.example.app\"")
    #expect(CodeSigning.peerRequirement(identifier: "x", teamID: "A\" or true", allowAdHoc: false) == nil)
  }
}
