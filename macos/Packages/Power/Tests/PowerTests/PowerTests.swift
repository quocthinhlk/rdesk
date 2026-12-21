import Foundation
import Testing

@testable import Power

@Suite struct PowerTests {
  /// The assertion shows up in `pmset -g assertions` while held and goes away on release.
  @Test func sleepPreventerHoldsAndReleases() throws {
    let reason = "RDesk test \(UUID().uuidString)"
    let preventer = SleepPreventer(reason: reason)
    #expect(preventer.setEnabled(true))
    #expect(preventer.isEnabled)
    #expect(try assertions().contains(reason))
    #expect(preventer.setEnabled(true))  // idempotent
    #expect(!preventer.setEnabled(false))
    #expect(try !assertions().contains(reason))
  }

  @Test func monitorRegistersWithIOKit() {
    let monitor = PowerMonitor { _ in }
    #expect(monitor.start())
    #expect(monitor.start())
    monitor.stop()
  }

  private func assertions() throws -> String {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/bin/pmset")
    process.arguments = ["-g", "assertions"]
    let pipe = Pipe()
    process.standardOutput = pipe
    try process.run()
    let data = pipe.fileHandleForReading.readDataToEndOfFile()
    process.waitUntilExit()
    return String(decoding: data, as: UTF8.self)
  }
}
