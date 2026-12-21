import AgentCore
import Foundation

/// Receives the helper's events and hands them to the main actor.
final class AppEventReceiver: NSObject, AppXPC, @unchecked Sendable {
  private let handler: @Sendable (HelperEvent) -> Void

  init(handler: @escaping @Sendable (HelperEvent) -> Void) {
    self.handler = handler
  }

  func helperEvent(_ data: Data) {
    guard let event = try? XPCCodec.decode(HelperEvent.self, from: data) else { return }
    handler(event)
  }
}

/// Resumes a continuation once, whichever of the reply and the XPC error comes first.
private final class ReplyOnce<Value: Sendable>: @unchecked Sendable {
  private let lock = NSLock()
  private var continuation: CheckedContinuation<Value, Error>?

  init(_ continuation: CheckedContinuation<Value, Error>) { self.continuation = continuation }

  func resume(with result: Result<Value, Error>) {
    let pending: CheckedContinuation<Value, Error>? = lock.withLock {
      defer { continuation = nil }
      return continuation
    }
    pending?.resume(with: result)
  }
}

/// The XPC connection to RDeskSessionHelper. launchd starts the helper when the connection is first used.
@MainActor
final class HelperClient {
  private var connection: NSXPCConnection?
  private let requirement: String?
  var onEvent: (HelperEvent) -> Void = { _ in }
  /// The helper went away (it quit or crashed); the next call starts it again.
  var onDisconnect: () -> Void = {}

  init() {
    #if DEBUG
      let allowAdHoc = true
    #else
      let allowAdHoc = false
    #endif
    requirement = CodeSigning.peerRequirement(
      identifier: HelperService.helperIdentifier, teamID: CodeSigning.ownTeamID(), allowAdHoc: allowAdHoc)
  }

  private func currentConnection() throws -> NSXPCConnection {
    if let connection { return connection }
    guard let requirement else { throw HelperError(.helperUnavailable) }
    let connection = NSXPCConnection(machServiceName: HelperService.machServiceName, options: [])
    connection.setCodeSigningRequirement(requirement)
    connection.remoteObjectInterface = NSXPCInterface(with: HelperXPC.self)
    connection.exportedInterface = NSXPCInterface(with: AppXPC.self)
    connection.exportedObject = AppEventReceiver { [weak self] event in
      Task { @MainActor in self?.onEvent(event) }
    }
    // XPC calls these handlers on its own queue. Without @Sendable they would inherit the main actor and trap.
    connection.invalidationHandler = { @Sendable [weak self] in
      Task { @MainActor in
        self?.connection = nil
        self?.onDisconnect()
      }
    }
    connection.interruptionHandler = { @Sendable [weak self] in
      Task { @MainActor in self?.onDisconnect() }
    }
    connection.resume()
    self.connection = connection
    return connection
  }

  /// Calls the helper and decodes its `HelperReply<Value>`.
  func call<Value: Codable & Sendable>(
    _ type: Value.Type, _ body: @escaping (any HelperXPC, @escaping @Sendable (Data) -> Void) -> Void
  ) async throws -> Value {
    let connection = try currentConnection()
    return try await withCheckedThrowingContinuation { continuation in
      let once = ReplyOnce(continuation)
      let proxy = connection.remoteObjectProxyWithErrorHandler { @Sendable _ in
        once.resume(with: .failure(HelperError(.helperUnavailable)))
      }
      guard let helper = proxy as? any HelperXPC else {
        once.resume(with: .failure(HelperError(.helperUnavailable)))
        return
      }
      body(helper) { data in
        once.resume(
          with: Result {
            try XPCCodec.decode(HelperReply<Value>.self, from: data).get()
          })
      }
    }
  }

  func state() async throws -> HelperState {
    try await call(HelperState.self) { $0.fetchState(reply: $1) }
  }
}
