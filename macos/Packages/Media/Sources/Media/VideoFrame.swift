import Foundation
import os.log
import SwiftProtobuf

// MARK: - Video Frame

/// A video frame buffer with timestamp, to be encoded and sent via RTC.
public struct VideoFrame: Sendable {
  public let pixelBuffer: CMVideoBuffer
  public let timestamp: CMTime
  public let duration: CMTime

  public init(pixelBuffer: CMVideoBuffer, timestamp: CMTime, duration: CMTime) {
    self.pixelBuffer = pixelBuffer
    self.timestamp = timestamp
    self.duration = duration
  }
}