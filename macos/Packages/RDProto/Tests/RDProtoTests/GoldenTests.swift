import Foundation
import SwiftProtobuf
import Testing

@testable import RDProto

/// Decodes the bytes written by server/test/contract (Go) and checks that swift-protobuf reads
/// and writes the same wire format.
@Suite struct GoldenTests {
  private static let golden: [String: String] = {
    let url = URL(filePath: #filePath)
      .deletingLastPathComponent()
      .appending(path: "../../../../../proto/testdata/golden.json")
      .standardized
    guard let data = try? Data(contentsOf: url),
      let object = try? JSONSerialization.jsonObject(with: data) as? [String: String]
    else { return [:] }
    return object
  }()

  private func bytes(_ name: String) throws -> Data {
    try #require(Self.golden[name].flatMap { Data(base64Encoded: $0) }, "missing golden \(name)")
  }

  @Test func serverFrameWithSessionRequest() throws {
    let data = try bytes("server_frame_session_request")
    let frame = try Rdesk_V1_ServerFrame(serializedBytes: data)
    #expect(frame.version == 1)
    #expect(frame.msgID == 7)
    #expect(frame.correlationID == 3)
    #expect(frame.tsUnixMs == 1_700_000_000_123)
    guard case .sessionRequest(let request) = frame.payload else {
      Issue.record("unexpected payload \(String(describing: frame.payload))")
      return
    }
    #expect(request.sessionID == "0193b8e4-7c2a-7000-8000-000000000001")
    #expect(request.iceServers.first?.urls.count == 2)
    #expect(request.requestedPreset == .balanced)
    #expect(try frame.serializedBytes() == data)
  }

  @Test func inputEventWithKey() throws {
    let data = try bytes("input_event_key")
    let event = try Rdesk_V1_InputEvent(serializedBytes: data)
    #expect(event.seq == 42)
    guard case .key(let key) = event.event else {
      Issue.record("unexpected event \(String(describing: event.event))")
      return
    }
    #expect(key.code == "KeyA")
    #expect(key.down)
    #expect(key.modifiers == UInt32(Rdesk_V1_Modifier.shift.rawValue | Rdesk_V1_Modifier.meta.rawValue))
    #expect(try event.serializedBytes() == data)
  }

  @Test func inputEventWithPointerButton() throws {
    let data = try bytes("input_event_pointer_button")
    let event = try Rdesk_V1_InputEvent(serializedBytes: data)
    guard case .pointerButton(let button) = event.event else {
      Issue.record("unexpected event \(String(describing: event.event))")
      return
    }
    #expect(button.button == .right)
    #expect(button.x == 0.25)
    #expect(try event.serializedBytes() == data)
  }
}
