/// Reconnect delays of docs/PROTOCOL.md §1.5: 1 s, 2 s, 4 s… at most 60 s, each ±20% at random.
public struct Backoff: Sendable, Equatable {
  public static let initial: Double = 1
  public static let maximum: Double = 60
  public static let jitter: Double = 0.2

  public private(set) var attempt = 0

  public init() {}

  /// The next delay in seconds.
  /// - Parameter random: a value in [0, 1); 0.5 gives the delay without jitter.
  public mutating func next(random: Double) -> Double {
    let base = min(Self.initial * Double(1 << min(attempt, 16)), Self.maximum)
    attempt += 1
    let r = min(max(random, 0), 1)
    return base * (1 + Self.jitter * (2 * r - 1))
  }

  /// After a connection that authenticated: start from 1 s again.
  public mutating func reset() { attempt = 0 }
}
