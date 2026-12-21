import AgentCore
import Foundation
import os

/// Accepts XPC connections from RDesk.app only (same team; Debug builds may be ad hoc).
final class HelperListener: NSObject, NSXPCListenerDelegate, @unchecked Sendable {
  private let controller: AgentController
  private let listener = NSXPCListener(machServiceName: HelperService.machServiceName)
  private let log = Logger(subsystem: "io.github.quocthinhlk.rdesk", category: "xpc")
  private let requirement: String?

  init(controller: AgentController) {
    self.controller = controller
    #if DEBUG
      let allowAdHoc = true
    #else
      let allowAdHoc = false
    #endif
    requirement = CodeSigning.peerRequirement(
      identifier: HelperService.appIdentifier, teamID: CodeSigning.ownTeamID(), allowAdHoc: allowAdHoc)
    super.init()
    listener.delegate = self
  }

  func start() {
    if requirement == nil { log.error("unsigned release build: refusing every XPC connection") }
    listener.resume()
  }

  func listener(_ listener: NSXPCListener, shouldAcceptNewConnection connection: NSXPCConnection) -> Bool {
    guard let requirement else { return false }
    connection.setCodeSigningRequirement(requirement)
    connection.exportedInterface = NSXPCInterface(with: HelperXPC.self)
    connection.exportedObject = HelperXPCService(controller: controller)
    connection.remoteObjectInterface = NSXPCInterface(with: AppXPC.self)
    let link = ClientLink(connection)
    let controller = self.controller
    connection.invalidationHandler = { Task { await controller.removeClient(link) } }
    Task { await controller.addClient(link) }
    connection.resume()
    return true
  }
}

/// The calls of RDesk.app, forwarded to the controller. Tokens are passed on and never logged.
final class HelperXPCService: NSObject, HelperXPC, @unchecked Sendable {
  private let controller: AgentController

  init(controller: AgentController) {
    self.controller = controller
  }

  private func respond<Value: Codable & Sendable>(
    _ reply: @escaping @Sendable (Data) -> Void, _ body: @escaping @Sendable () async throws -> Value
  ) {
    Task {
      do {
        reply(XPCCodec.encode(HelperReply.success(try await body())))
      } catch {
        reply(XPCCodec.encode(HelperReply<Value>.failure(AgentController.helperError(error))))
      }
    }
  }

  func fetchState(reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { await self.controller.state }
  }

  func previewToken(_ token: String, serverURL: String, reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { try await self.controller.preview(token: token, serverURL: serverURL) }
  }

  func enroll(token: String, serverURL: String, deviceName: String, reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { try await self.controller.enroll(token: token, serverURL: serverURL, deviceName: deviceName) }
  }

  func unenroll(reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { await self.controller.unenroll() }
  }

  func setKeepAwake(_ on: Bool, reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { await self.controller.setKeepAwake(on) }
  }

  func reconnect(reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { await self.controller.reconnect() }
  }

  func requestPermission(_ permission: String, reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) {
      guard let kind = PermissionKind(rawValue: permission) else { throw HelperError(.internalError) }
      return await self.controller.requestPermission(kind)
    }
  }

  func endSession(reply: @escaping @Sendable (Data) -> Void) {
    respond(reply) { await self.controller.endSession() }
  }

  func shutdown(reply: @escaping @Sendable (Data) -> Void) {
    Task {
      await controller.shutdown()
      reply(XPCCodec.encode(HelperReply.success(await controller.state)))
      // Let the reply leave, then exit cleanly; launchd starts the helper again on the next connection.
      try? await Task.sleep(for: .milliseconds(200))
      exit(0)
    }
  }
}
