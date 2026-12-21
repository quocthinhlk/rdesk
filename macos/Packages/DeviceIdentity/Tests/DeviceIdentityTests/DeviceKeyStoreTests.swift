import AgentCore
import CryptoKit
import Foundation
import Testing

@testable import DeviceIdentity

/// Uses the login keychain with a throwaway service name, removed after each test.
@Suite(.serialized) struct DeviceKeyStoreTests {
  let item = KeychainItem(
    service: "io.github.quocthinhlk.rdesk.tests.\(UUID().uuidString)", account: "device-key", label: "RDesk test key")

  private func verify(_ key: DeviceKey, signs message: Data) throws -> Bool {
    let publicKey = try P256.Signing.PublicKey(derRepresentation: key.publicKeySPKI)
    let signature = try P256.Signing.ECDSASignature(derRepresentation: try key.sign(message))
    return publicKey.isValidSignature(signature, for: message)
  }

  @Test func softwareKeyRoundTrip() throws {
    let store = DeviceKeyStore(item: item)
    defer { try? store.delete() }
    #expect(try store.load() == nil)

    let created = try store.create(preferSecureEnclave: false)
    #expect(created.kind == .software)
    #expect(created.publicKeySPKI.count == 91)
    let loaded = try #require(try store.load())
    #expect(loaded.publicKeySPKI == created.publicKeySPKI)
    let message = AgentAuth.message(nonce: Data(count: 32), deviceID: UUID())
    #expect(try verify(loaded, signs: message))

    try store.delete()
    #expect(try store.load() == nil)
  }

  @Test(.enabled(if: SecureEnclave.isAvailable)) func secureEnclaveKeyRoundTrip() throws {
    let store = DeviceKeyStore(item: item)
    defer { try? store.delete() }
    let created = try store.create()
    #expect(created.kind == .secureEnclave)
    let loaded = try #require(try store.load())
    #expect(loaded.kind == .secureEnclave)
    #expect(loaded.publicKeySPKI == created.publicKeySPKI)
    #expect(try verify(loaded, signs: Data("challenge".utf8)))
  }

  @Test func createReplacesTheKey() throws {
    let store = DeviceKeyStore(item: item)
    defer { try? store.delete() }
    let first = try store.create(preferSecureEnclave: false)
    let second = try store.create(preferSecureEnclave: false)
    #expect(first.publicKeySPKI != second.publicKeySPKI)
    #expect(try store.load()?.publicKeySPKI == second.publicKeySPKI)
  }

  @Test func refusesUnknownFormats() throws {
    defer { try? item.delete() }
    try item.write(Data([9, 1, 2, 3]))
    #expect(throws: DeviceKeyError.unreadable) { try DeviceKeyStore(item: item).load() }
  }
}
