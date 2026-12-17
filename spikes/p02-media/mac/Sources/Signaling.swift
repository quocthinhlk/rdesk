import Foundation

struct SignalMessage: Codable, Sendable {
  var type: String
  var sdp: String?
  var candidate: String?
  var sdpMid: String?
  var sdpMLineIndex: Int32?
}

struct TurnCredentials: Decodable, Sendable {
  let username: String
  let credential: String
  let turnDomain: String
  let tls443Enabled: Bool
}

/// Talks to the nettest server: TURN credentials over HTTP, SDP and ICE over a WebSocket.
@MainActor
final class Signaling {
  private let base: URL
  private let room: String
  private let key: String
  private var task: URLSessionWebSocketTask?

  init(base: URL, room: String, key: String) {
    self.base = base
    self.room = room
    self.key = key
  }

  func credentials() async throws -> TurnCredentials {
    let (data, response) = try await URLSession.shared.data(from: url("creds", []))
    guard (response as? HTTPURLResponse)?.statusCode == 200 else {
      throw ProbeError("cannot get TURN credentials; check the server address and SPIKE_KEY")
    }
    return try JSONDecoder().decode(TurnCredentials.self, from: data)
  }

  func connect() -> AsyncThrowingStream<SignalMessage, any Error> {
    var target = URLComponents(
      url: url("signal", [.init(name: "room", value: room), .init(name: "role", value: "agent")]),
      resolvingAgainstBaseURL: false)!
    target.scheme = base.scheme == "https" ? "wss" : "ws"
    let task = URLSession.shared.webSocketTask(with: target.url!)
    self.task = task
    task.resume()
    return AsyncThrowingStream { continuation in
      let reader = Task {
        do {
          while true {
            guard case .string(let text) = try await task.receive() else { continue }
            continuation.yield(try JSONDecoder().decode(SignalMessage.self, from: Data(text.utf8)))
          }
        } catch {
          continuation.finish(throwing: error)
        }
      }
      continuation.onTermination = { _ in
        reader.cancel()
        task.cancel(with: .goingAway, reason: nil)
      }
    }
  }

  func send(_ message: SignalMessage) async throws {
    let text = String(decoding: try JSONEncoder().encode(message), as: UTF8.self)
    try await task?.send(.string(text))
  }

  private func url(_ path: String, _ items: [URLQueryItem]) -> URL {
    base.appending(path: path).appending(queryItems: items + [.init(name: "key", value: key)])
  }
}
