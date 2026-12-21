import AgentCore
import CryptoKit
import Foundation

/// The device's P-256 key. The private key never leaves the Mac (CLAUDE.md §7.5): a Secure Enclave key
/// cannot be exported at all, and only its encrypted handle is stored.
public struct DeviceKey: MessageSigner {
  enum Backing: Sendable {
    case enclave(SecureEnclave.P256.Signing.PrivateKey)
    case software(P256.Signing.PrivateKey)
  }

  let backing: Backing

  public var kind: KeyKind {
    switch backing {
    case .enclave: return .secureEnclave
    case .software: return .software
    }
  }

  /// SubjectPublicKeyInfo DER, as `POST /v1/agent/enroll` wants it.
  public var publicKeySPKI: Data {
    switch backing {
    case .enclave(let key): return key.publicKey.derRepresentation
    case .software(let key): return key.publicKey.derRepresentation
    }
  }

  /// ECDSA P-256 over SHA-256, DER encoded.
  public func sign(_ message: Data) throws -> Data {
    switch backing {
    case .enclave(let key): return try key.signature(for: message).derRepresentation
    case .software(let key): return try key.signature(for: message).derRepresentation
    }
  }
}

public enum DeviceKeyError: Error, Equatable, Sendable {
  /// The stored key is not in a format this version knows.
  case unreadable
}

/// Creates, loads and deletes the device key in the Keychain.
public struct DeviceKeyStore: Sendable {
  private let item: KeychainItem

  /// Stored bytes: one tag byte, then the key.
  private enum Tag: UInt8 {
    /// `SecureEnclave.P256.Signing.PrivateKey.dataRepresentation`: an encrypted handle, usable only on this Mac.
    case enclave = 1
    /// `P256.Signing.PrivateKey.rawRepresentation`.
    case software = 2
  }

  public static let defaultItem = KeychainItem(
    service: "io.github.quocthinhlk.rdesk.device-key", account: "device-key", label: "RDesk device key")

  public init(item: KeychainItem = DeviceKeyStore.defaultItem) {
    self.item = item
  }

  public func load() throws -> DeviceKey? {
    guard let stored = try item.read(), let first = stored.first else { return nil }
    let body = stored.dropFirst()
    switch Tag(rawValue: first) {
    case .enclave:
      return DeviceKey(backing: .enclave(try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: body)))
    case .software:
      return DeviceKey(backing: .software(try P256.Signing.PrivateKey(rawRepresentation: body)))
    case nil:
      throw DeviceKeyError.unreadable
    }
  }

  /// A new key, replacing any stored one: every enrollment gets a fresh key (ADR-0016).
  /// - Parameter preferSecureEnclave: false only in tests.
  public func create(preferSecureEnclave: Bool = true) throws -> DeviceKey {
    let key: DeviceKey
    var stored: Data
    if preferSecureEnclave, SecureEnclave.isAvailable,
      let enclave = try? SecureEnclave.P256.Signing.PrivateKey()
    {
      key = DeviceKey(backing: .enclave(enclave))
      stored = Data([Tag.enclave.rawValue])
      stored.append(enclave.dataRepresentation)
    } else {
      let software = P256.Signing.PrivateKey()
      key = DeviceKey(backing: .software(software))
      stored = Data([Tag.software.rawValue])
      stored.append(software.rawRepresentation)
    }
    try item.write(stored)
    return key
  }

  public func delete() throws {
    try item.delete()
  }
}
