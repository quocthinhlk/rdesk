import Foundation

// MARK: - Power Settings (Nguồn điện)

/// Represents one line of `pmset -g custom` output (AC/Battery key → value).
public struct PowerSetting: Sendable, Equatable {
  public let domain: String   // "AC Power" | "Battery Power" | ...
  public let key: String      // e.g. "sleep", "displaysleep"
  public let value: String    // e.g. "0", "1", "15"
}

/// Reads / applies power configuration via `pmset`. All shell commands require admin
/// confirmation when changing settings; reading does not.
public actor PowerSettings {
  private var cached: [PowerSetting] = []

  /// Run `pmset -g custom` and parse the output into [PowerSetting].
  public func read() async -> [PowerSetting] {
    guard let data = try? run("pmset", ["-g", "custom"]) else { return [] }
    let text = String(decoding: data, as: UTF8.self)
    var out: [PowerSetting] = []
    var currentDomain = ""
    for rawLine in text.split(whereSeparator: { $0.isNewline }) {
      let line = rawLine.trimmingCharacters(in: .whitespaces)
      guard !line.isEmpty else { continue }
      // "AC Power:" domain header
      if line.hasSuffix(":") {
        currentDomain = String(line.dropLast()).trimmingCharacters(in: .whitespaces)
        continue
      }
      // Key/value line like "        sleep 1"
      let parts = line.split(separator: " ", maxSplits: 1, omittingEmptySubsequences: true)
      guard parts.count == 2 else { continue }
      out.append(PowerSetting(
        domain: currentDomain,
        key: String(parts[0]),
        value: String(parts[1])
      ))
    }
    cached = out
    return out
  }

  /// Current `sleep` value for AC power ("0" = never sleep while plugged in).
  public var acSleepValue: String? {
    cached.first(where: { $0.domain.contains("AC Power") && $0.key == "sleep" })?.value
  }

  /// Current `displaysleep` value for AC power.
  public var acDisplaySleepValue: String? {
    cached.first(where: { $0.domain.contains("AC Power") && $0.key == "displaysleep" })?.value
  }

  /// Apply recommended config for AC power: `sleep 0` (never sleep while plugged in).
  /// Shows macOS administrator confirmation dialog.
  public func applyNeverSleepOnAC() async throws {
    let previous = try readSetting(domainContains: "AC Power", key: "sleep")
    try run("osascript", ["-e", "do shell script \"pmset -c sleep 0\" with administrator privileges"])
    cached.removeAll()
    _ = try? read()
  }

  /// Undo the last AC `sleep 0` restore to previous (if known).
  public func undoAcSleep() async throws {
    guard let previous = cached.first(where: { $0.domain.contains("AC Power") && $0.key == "sleep" })?.value
    else { return }
    try run("osascript", ["-e", "do shell script \"pmset -c sleep \(previous)\" with administrator privileges"])
    cached.removeAll()
    _ = try? read()
  }

  // MARK: Private

  private func run(_ path: String, _ args: [String]) throws -> Data {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: path)
    process.arguments = args
    let pipe = Pipe()
    process.standardOutput = pipe
    try process.run()
    process.waitUntilExit()
    return pipe.fileHandleForReading.readDataToEndOfFile()
  }

  private func readSetting(domainContains: String, key: String) throws -> String? {
    try cached.first(where: { $0.domain.contains(domainContains) && $0.key == key })?.value ?? nil
  }
}