import CoreGraphics
import CoreMedia
import CoreVideo
import Foundation
import ScreenCaptureKit

public enum CaptureError: Error, Equatable {
  case displayNotFound
}

/// Captures the main display with ScreenCaptureKit, without the pointer, and hands each frame to
/// `onFrame` without copying pixels.
///
/// ScreenCaptureKit sends nothing while the screen is still. The last frame is repeated every half
/// second so a viewer that joins, or an encoder asked for a keyframe, still gets a picture.
/// Mutable state lives on `queue`, which is also the sample handler queue.
public final class ScreenCapturer: NSObject, SCStreamOutput, SCStreamDelegate, @unchecked Sendable {
  public typealias FrameHandler = @Sendable (CVPixelBuffer, _ timestampNs: Int64) -> Void

  private let onFrame: FrameHandler
  private let onStop: @Sendable (String) -> Void
  private let queue = DispatchQueue(label: "io.github.quocthinhlk.rdesk.capture", qos: .userInteractive)

  private var lastFrame: CVPixelBuffer?
  private var lastSentNs: Int64 = 0
  private var frames = 0
  private var countedSince = DispatchTime.now()
  private var repeatTimer: DispatchSourceTimer?
  private var stream: SCStream?
  private var filter: SCContentFilter?

  /// - Parameters:
  ///   - onFrame: called on the capture queue for every new or repeated frame.
  ///   - onStop: called when macOS stops the stream (permission withdrawn, display gone).
  public init(onFrame: @escaping FrameHandler, onStop: @escaping @Sendable (String) -> Void) {
    self.onFrame = onFrame
    self.onStop = onStop
  }

  /// Starts capturing; returns the frame size.
  public func start(maxSide: Int, fps: Int) async throws -> CaptureSize {
    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    guard let display = content.displays.first(where: { $0.displayID == CGMainDisplayID() }) else {
      throw CaptureError.displayNotFound
    }
    let filter = SCContentFilter(display: display, excludingWindows: [])
    let (config, size) = Self.configuration(filter: filter, maxSide: maxSide, fps: fps)
    let stream = SCStream(filter: filter, configuration: config, delegate: self)
    try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
    try await stream.startCapture()
    queue.sync {
      self.stream = stream
      self.filter = filter
      self.startRepeatTimer()
    }
    return size
  }

  /// Changes resolution and frame rate of a running capture.
  public func update(maxSide: Int, fps: Int) async throws -> CaptureSize? {
    let (stream, filter) = queue.sync { (self.stream, self.filter) }
    guard let stream, let filter else { return nil }
    let (config, size) = Self.configuration(filter: filter, maxSide: maxSide, fps: fps)
    try await stream.updateConfiguration(config)
    return size
  }

  public func stop() async {
    let stream: SCStream? = queue.sync {
      defer {
        self.stream = nil
        self.filter = nil
        repeatTimer?.cancel()
        repeatTimer = nil
        lastFrame = nil
      }
      return self.stream
    }
    try? await stream?.stopCapture()
  }

  /// New frames per second since the previous call; repeated frames do not count.
  public func takeFrameRate() -> Float {
    queue.sync {
      let now = DispatchTime.now()
      let seconds = Double(now.uptimeNanoseconds - countedSince.uptimeNanoseconds) / 1e9
      defer {
        frames = 0
        countedSince = now
      }
      return seconds > 0 ? Float(Double(frames) / seconds) : 0
    }
  }

  private static func configuration(filter: SCContentFilter, maxSide: Int, fps: Int)
    -> (SCStreamConfiguration, CaptureSize)
  {
    let scale = CGFloat(filter.pointPixelScale)
    let native = CaptureSize(
      width: Int(filter.contentRect.width * scale), height: Int(filter.contentRect.height * scale))
    let size = CaptureSize.fitting(native: native, maxSide: maxSide)
    let config = SCStreamConfiguration()
    config.width = size.width
    config.height = size.height
    config.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(max(1, fps)))
    config.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    config.colorMatrix = CGDisplayStream.yCbCrMatrix_ITU_R_709_2
    config.colorSpaceName = CGColorSpace.sRGB
    config.queueDepth = 5
    // The viewer draws the pointer from CursorSnapshot (cursor channel), without network delay.
    config.showsCursor = false
    return (config, size)
  }

  private func startRepeatTimer() {
    let timer = DispatchSource.makeTimerSource(queue: queue)
    timer.schedule(deadline: .now() + 0.5, repeating: 0.25)
    timer.setEventHandler { [weak self] in
      guard let self, let frame = lastFrame else { return }
      let now = Self.hostTimeNs()
      if now - lastSentNs > 500_000_000 { send(frame, at: now) }
    }
    timer.resume()
    repeatTimer?.cancel()
    repeatTimer = timer
  }

  private func send(_ buffer: CVPixelBuffer, at timeNs: Int64) {
    lastSentNs = timeNs
    onFrame(buffer, timeNs)
  }

  private static func hostTimeNs() -> Int64 {
    CMTimeConvertScale(CMClockGetTime(CMClockGetHostTimeClock()), timescale: 1_000_000_000, method: .default).value
  }

  // MARK: SCStreamOutput, on `queue`

  public func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
    guard type == .screen, sample.isValid,
      let info = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false)
        as? [[SCStreamFrameInfo: Any]],
      let status = info.first?[.status] as? Int, status == SCFrameStatus.complete.rawValue,
      let pixels = sample.imageBuffer
    else { return }
    let time = CMTimeConvertScale(sample.presentationTimeStamp, timescale: 1_000_000_000, method: .default)
    lastFrame = pixels
    frames += 1
    send(pixels, at: time.value)
  }

  // MARK: SCStreamDelegate

  public func stream(_ stream: SCStream, didStopWithError error: any Error) {
    let error = error as NSError
    onStop("\(error.domain) \(error.code)")
  }
}
