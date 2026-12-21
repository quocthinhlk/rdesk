import Foundation
import Security

public struct KeychainError: Error, Equatable, Sendable {
  public let status: OSStatus
}

/// One generic-password item of the login keychain.
///
/// The data-protection keychain needs an entitlement that ad hoc and Apple Development builds of a
/// command-line helper cannot have (`errSecMissingEntitlement`, verified in ADR-0013), so the file-based
/// login keychain is used. Its access list trusts the binary that created the item.
public struct KeychainItem: Sendable {
  public let service: String
  public let account: String
  public let label: String

  public init(service: String, account: String, label: String) {
    self.service = service
    self.account = account
    self.label = label
  }

  private var query: [CFString: Any] {
    [kSecClass: kSecClassGenericPassword, kSecAttrService: service, kSecAttrAccount: account]
  }

  public func read() throws -> Data? {
    var query = self.query
    query[kSecReturnData] = true
    query[kSecMatchLimit] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    switch status {
    case errSecSuccess:
      return result as? Data
    case errSecItemNotFound:
      return nil
    default:
      throw KeychainError(status: status)
    }
  }

  /// Replaces the item.
  public func write(_ data: Data) throws {
    try delete()
    var attributes = query
    attributes[kSecValueData] = data
    attributes[kSecAttrLabel] = label
    let status = SecItemAdd(attributes as CFDictionary, nil)
    guard status == errSecSuccess else { throw KeychainError(status: status) }
  }

  public func delete() throws {
    let status = SecItemDelete(query as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else { throw KeychainError(status: status) }
  }
}
