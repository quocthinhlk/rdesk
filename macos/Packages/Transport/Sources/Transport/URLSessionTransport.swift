import AgentCore
import Foundation

/// REST over URLSession. No cookies, no cache, TLS checked by the system (CLAUDE.md §7.6).
public struct URLSessionHTTPTransport: HTTPTransport {
  private let session: URLSession

  public init() {
    let config = URLSessionConfiguration.ephemeral
    config.httpCookieStorage = nil
    config.urlCache = nil
    config.httpShouldSetCookies = false
    session = URLSession(configuration: config)
  }

  public func send(_ request: URLRequest) async throws -> HTTPResponse {
    let (data, response) = try await session.data(for: request)
    guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
    var headers: [String: String] = [:]
    for (key, value) in http.allHeaderFields {
      if let key = key as? String, let value = value as? String { headers[key] = value }
    }
    return HTTPResponse(status: http.statusCode, headers: headers, body: data)
  }
}

/// Opens WebSockets with URLSessionWebSocketTask, one URLSession per socket.
public struct URLSessionWebSocketDialer: WebSocketDialer {
  /// Frames from the server are small (docs/PROTOCOL.md §1.4); twice the limit leaves room.
  public static let maximumMessageSize = 128 * 1024
  public static let openTimeout: TimeInterval = 15

  public init() {}

  public func connect(to url: URL) async throws -> any WebSocket {
    let delegate = SocketDelegate()
    let config = URLSessionConfiguration.ephemeral
    config.httpCookieStorage = nil
    config.urlCache = nil
    // The server may stay quiet for long; liveness comes from heartbeats and pings, not from this timeout.
    config.timeoutIntervalForRequest = 24 * 3600
    config.timeoutIntervalForResource = 365 * 24 * 3600
    let session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
    var request = URLRequest(url: url)
    request.timeoutInterval = Self.openTimeout
    let task = session.webSocketTask(with: request)
    task.maximumMessageSize = Self.maximumMessageSize
    let socket = URLSessionSocket(task: task, session: session)
    task.resume()
    do {
      try await delegate.waitUntilOpen(timeout: Self.openTimeout)
    } catch {
      await socket.close(code: 1000)
      throw error
    }
    return socket
  }
}

final class URLSessionSocket: WebSocket, @unchecked Sendable {
  private let task: URLSessionWebSocketTask
  private let session: URLSession

  init(task: URLSessionWebSocketTask, session: URLSession) {
    self.task = task
    self.session = session
  }

  func send(_ data: Data) async throws {
    do {
      try await task.send(.data(data))
    } catch {
      throw closedError()
    }
  }

  func receive() async throws -> Data {
    while true {
      let message: URLSessionWebSocketTask.Message
      do {
        message = try await task.receive()
      } catch {
        throw closedError()
      }
      switch message {
      case .data(let data):
        return data
      case .string:
        continue  // the protocol only uses binary frames
      @unknown default:
        continue
      }
    }
  }

  func ping() async throws {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      task.sendPing { error in
        if let error {
          continuation.resume(throwing: error)
        } else {
          continuation.resume()
        }
      }
    }
  }

  func close(code: Int) async {
    let closeCode = URLSessionWebSocketTask.CloseCode(rawValue: code) ?? .normalClosure
    task.cancel(with: closeCode, reason: nil)
    session.finishTasksAndInvalidate()
  }

  /// The peer's close code (4403, 4409…) when it sent one, nil when the connection just broke.
  private func closedError() -> WebSocketClosed {
    let code = task.closeCode
    return WebSocketClosed(code: code == .invalid ? nil : code.rawValue)
  }
}

/// Reports when the WebSocket handshake finished or failed.
private final class SocketDelegate: NSObject, URLSessionWebSocketDelegate, @unchecked Sendable {
  private let lock = NSLock()
  private var result: Result<Void, Error>?
  private var waiter: CheckedContinuation<Void, Error>?

  func waitUntilOpen(timeout: TimeInterval) async throws {
    try await withThrowingTaskGroup(of: Void.self) { group in
      group.addTask {
        try await withCheckedThrowingContinuation { continuation in
          self.lock.lock()
          if let result = self.result {
            self.lock.unlock()
            continuation.resume(with: result)
          } else {
            self.waiter = continuation
            self.lock.unlock()
          }
        }
      }
      group.addTask {
        try await Task.sleep(for: .seconds(timeout))
        self.finish(.failure(URLError(.timedOut)))
      }
      try await group.next()
      group.cancelAll()
    }
  }

  private func finish(_ outcome: Result<Void, Error>) {
    lock.lock()
    guard result == nil else {
      lock.unlock()
      return
    }
    result = outcome
    let waiter = self.waiter
    self.waiter = nil
    lock.unlock()
    waiter?.resume(with: outcome)
  }

  func urlSession(
    _ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?
  ) {
    finish(.success(()))
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    finish(.failure(error ?? URLError(.networkConnectionLost)))
  }

  func urlSession(
    _ session: URLSession, webSocketTask: URLSessionWebSocketTask,
    didCloseWith closeCode: URLSessionWebSocketTask.CloseCode, reason: Data?
  ) {
    finish(.failure(WebSocketClosed(code: closeCode.rawValue)))
  }
}
