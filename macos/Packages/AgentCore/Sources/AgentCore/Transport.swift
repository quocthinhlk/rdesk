import Foundation

/// A WebSocket that carries binary frames. Implemented with URLSession in the Transport package
/// and by scripted fakes in tests.
public protocol WebSocket: Sendable {
  func send(_ data: Data) async throws
  /// The next binary message. Throws `WebSocketClosed` once the socket is closed.
  func receive() async throws -> Data
  /// A WebSocket ping that returns when the pong arrives.
  func ping() async throws
  func close(code: Int) async
}

/// The socket closed; `code` is the close code the peer sent, nil when the connection just broke.
public struct WebSocketClosed: Error, Equatable, Sendable {
  public let code: Int?
  public init(code: Int?) { self.code = code }
}

public protocol WebSocketDialer: Sendable {
  func connect(to url: URL) async throws -> any WebSocket
}

public struct HTTPResponse: Sendable, Equatable {
  public let status: Int
  public let headers: [String: String]
  public let body: Data

  public init(status: Int, headers: [String: String] = [:], body: Data = Data()) {
    self.status = status
    self.headers = headers
    self.body = body
  }

  /// Header lookup, case ignored.
  public func header(_ name: String) -> String? {
    headers.first { $0.key.caseInsensitiveCompare(name) == .orderedSame }?.value
  }
}

public protocol HTTPTransport: Sendable {
  func send(_ request: URLRequest) async throws -> HTTPResponse
}

/// Waits; tests replace it to run reconnect loops without real delays.
public protocol Sleeper: Sendable {
  func sleep(seconds: Double) async throws
}

public struct TaskSleeper: Sleeper {
  public init() {}
  public func sleep(seconds: Double) async throws {
    try await Task.sleep(for: .milliseconds(Int(seconds * 1000)))
  }
}
