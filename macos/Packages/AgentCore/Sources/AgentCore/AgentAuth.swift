import Foundation

/// The challenge-response of ADR-0004 and docs/PROTOCOL.md §2.2.
public enum AgentAuth {
  public static let context = "rdesk-agent-auth-v1"

  /// `UTF-8(context) || nonce || UTF-8(device_id)`, the device ID in lowercase hyphenated form.
  public static func message(nonce: Data, deviceID: UUID) -> Data {
    var data = Data(context.utf8)
    data.append(nonce)
    data.append(Data(deviceID.uuidString.lowercased().utf8))
    return data
  }
}

/// Signs with the device key: ECDSA P-256 over SHA-256, DER encoded. Never exposes the private key.
public protocol MessageSigner: Sendable {
  func sign(_ message: Data) throws -> Data
}
