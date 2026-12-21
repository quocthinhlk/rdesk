import Foundation

/// The base URL of an RDesk server, validated, and the URLs the agent derives from it.
public struct ServerEndpoint: Sendable, Equatable, Codable, CustomStringConvertible {
  public enum ValidationError: Error, Equatable {
    case malformed
    /// http or ws to anything but localhost, or http while insecure URLs are not allowed.
    case insecure
    case unsupportedScheme
    /// User info, a query or a fragment: none of them belongs in a server address.
    case unexpectedParts
  }

  public let baseURL: URL

  private static let loopbackHosts: Set<String> = ["localhost", "127.0.0.1", "::1", "[::1]"]

  /// - Parameters:
  ///   - text: what the user typed or the build configured, such as `https://rdesk.example.com`.
  ///   - allowInsecureLocalhost: only Debug builds pass true, so that the dev stack on http://localhost works.
  ///     Release builds accept https only (CLAUDE.md §7.1).
  public init(_ text: String, allowInsecureLocalhost: Bool) throws {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard var parts = URLComponents(string: trimmed), let scheme = parts.scheme?.lowercased(),
      let host = parts.host?.lowercased(), !host.isEmpty
    else { throw ValidationError.malformed }
    guard parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil else {
      throw ValidationError.unexpectedParts
    }
    switch scheme {
    case "https":
      break
    case "http":
      guard allowInsecureLocalhost, Self.loopbackHosts.contains(host) else { throw ValidationError.insecure }
    default:
      throw ValidationError.unsupportedScheme
    }
    parts.scheme = scheme
    parts.host = host
    while parts.path.hasSuffix("/") { parts.path.removeLast() }
    guard let url = parts.url else { throw ValidationError.malformed }
    baseURL = url
  }

  /// `path` starts with a slash, for example `/v1/agent/enroll`.
  public func url(_ path: String) -> URL {
    // The base path has no trailing slash and the path starts with one: plain concatenation is right.
    URL(string: baseURL.absoluteString + path) ?? baseURL
  }

  /// `wss://host/v1/agent/ws` (`ws://` only for an allowed insecure localhost).
  public var agentWebSocketURL: URL {
    var parts = URLComponents(url: url("/v1/agent/ws"), resolvingAgainstBaseURL: false)
    parts?.scheme = baseURL.scheme == "https" ? "wss" : "ws"
    return parts?.url ?? baseURL
  }

  /// The `Origin`-free requests of the agent still need this header (CLAUDE.md §7.8).
  public static let requestHeader = (name: "X-RDesk-Request", value: "1")

  public var description: String { baseURL.absoluteString }
}
