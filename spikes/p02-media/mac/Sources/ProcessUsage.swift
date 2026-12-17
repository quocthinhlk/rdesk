import Darwin
import Foundation

/// CPU and memory of this process. Video encoding and screen composition run in system processes
/// (VTEncoderXPCService, WindowServer) and are not included.
struct ProcessUsage {
  private var lastCPU = Self.cpuSeconds()
  private var lastTime = ProcessInfo.processInfo.systemUptime

  /// CPU use since the previous call; 100 means one full core.
  mutating func cpuPercent() -> Double {
    let cpu = Self.cpuSeconds()
    let time = ProcessInfo.processInfo.systemUptime
    defer { (lastCPU, lastTime) = (cpu, time) }
    return time > lastTime ? (cpu - lastCPU) / (time - lastTime) * 100 : 0
  }

  static func memoryMB() -> Double {
    var info = task_vm_info_data_t()
    var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
    let result = withUnsafeMutablePointer(to: &info) {
      $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
        task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
      }
    }
    return result == KERN_SUCCESS ? Double(info.phys_footprint) / 1_048_576 : 0
  }

  private static func cpuSeconds() -> Double {
    var usage = rusage()
    getrusage(RUSAGE_SELF, &usage)
    let seconds = { (t: timeval) in Double(t.tv_sec) + Double(t.tv_usec) / 1e6 }
    return seconds(usage.ru_utime) + seconds(usage.ru_stime)
  }
}
