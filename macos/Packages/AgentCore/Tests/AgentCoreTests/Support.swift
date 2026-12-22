import CryptoKit
import Foundation

@testable import AgentCore

/// The challenge-response vectors shared with the server.
struct TestVectors: Decodable {
  struct Vector: Decodable {
    let name: String
    let publicKeySpkiB64: String
    let nonceHex: String
    let deviceId: String
    let messageHex: String
    let signatureDerB64: String
    let valid: Bool
  }

  let signatureVectors: [Vector]

  static func load() throws -> [Vector] {
    // Tests/AgentCoreTests/Support.swift -> repo root.
    let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
      .appendingPathComponent("../../../../../server/testdata/p256_vectors.json").standardizedFileURL
    let decoder = JSONDecoder()
    decoder.keyDecodingStrategy = .convertFromSnakeCase
    return try decoder.decode(TestVectors.self, from: Data(contentsOf: root)).signatureVectors
  }
}

extension Data {
  init?(hex: String) {
    guard hex.count.isMultiple(of: 2) else { return nil }
    var bytes = [UInt8]()
    var index = hex.startIndex
    while index < hex.endIndex {
      let next = hex.index(index, offsetBy: 2)
      guard let byte = UInt8(hex[index..<next], radix: 16) else { return nil }
      bytes.append(byte)
      index = next
    }
    self.init(bytes)
  }
}

/// A software P-256 key that signs like the device key.
struct SoftwareSigner: MessageSigner {
  let key = P256.Signing.PrivateKey()
  func sign(_ message: Data) throws -> Data { try key.signature(for: message).derRepresentation }
}

/// Thread-safe storage for test observations.
final class Locked<Value: Sendable>: @unchecked Sendable {
  private let lock = NSLock()
  private var value: Value
  init(_ value: Value) { self.value = value }
  func get() -> Value { lock.withLock { value } }
  func update(_ body: (inout Value) -> Void) { lock.withLock { body(&value) } }
}

/// Polls until `condition` holds, for at most `seconds` of real time.
func eventually(seconds: Double = 3, _ condition: @Sendable () async -> Bool) async -> Bool {
  let deadline = Date().addingTimeInterval(seconds)
  while Date() < deadline {
    if await condition() { return true }
    try? await Task.sleep(for: .milliseconds(5))
  }
  return await condition()
}

/// A FIFO that suspends readers until a value arrives.
actor AsyncQueue<Element: Sendable> {
  private var items: [Element] = []
  private var waiters: [CheckedContinuation<Element, Never>] = []

  func push(_ item: Element) {
    if waiters.isEmpty {
      items.append(item)
    } else {
      waiters.removeFirst().resume(returning: item)
    }
  }

  func pop() async -> Element {
    if !items.isEmpty { return items.removeFirst() }
    return await withCheckedContinuation { waiters.append($0) }
  }

  /// Waits for an element at most `seconds`; nil on timeout. The pending waiter is not left behind.
  func pop(timeout seconds: Double) async -> Element? {
    let deadline = Date().addingTimeInterval(seconds)
    while Date() < deadline {
      if !items.isEmpty { return items.removeFirst() }
      try? await Task.sleep(for: .milliseconds(5))
    }
    return items.isEmpty ? nil : items.removeFirst()
  }

  var count: Int { items.count }
}

/// Sleeps without waiting, except for the durations listed in `blocking`, which wait until cancelled.
/// Records every request.
final class TestSleeper: Sleeper, @unchecked Sendable {
  private let lock = NSLock()
  private var requests: [Double] = []
  private var blocking: [Double: Int]
  private let ticking: Set<Double>

  /// - Parameters:
  ///   - blocking: duration → how many requests of it return at once before the rest block.
  ///   - ticking: durations that pass after 5 ms, for polling loops.
  init(blocking: [Double: Int] = [:], ticking: Set<Double> = []) {
    self.blocking = blocking
    self.ticking = ticking
  }

  var recorded: [Double] { lock.withLock { requests } }

  func sleep(seconds: Double) async throws {
    if ticking.contains(seconds) {
      try await Task.sleep(for: .milliseconds(5))
      return
    }
    let block: Bool = lock.withLock {
      requests.append(seconds)
      guard let free = blocking[seconds] else { return false }
      if free > 0 {
        blocking[seconds] = free - 1
        return false
      }
      return true
    }
    if block {
      try await Task.sleep(for: .seconds(3600))
    } else {
      await Task.yield()
      try Task.checkCancellation()
    }
  }
}
