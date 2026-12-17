/// The version of an app or tool, read from its Info.plist values.
public struct AgentVersion: Sendable, Equatable, CustomStringConvertible {
  public let marketing: String
  public let build: String

  /// - Parameter info: the bundle's info dictionary, for example `Bundle.main.infoDictionary`.
  public init(info: [String: Any]?) {
    marketing = info?["CFBundleShortVersionString"] as? String ?? "0.0.0"
    build = info?["CFBundleVersion"] as? String ?? "0"
  }

  public var description: String { "\(marketing) (\(build))" }
}
