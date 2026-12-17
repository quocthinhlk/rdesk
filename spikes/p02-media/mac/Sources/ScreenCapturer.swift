import CoreGraphics
import CoreMedia
import ScreenCaptureKit
@preconcurrency import WebRTC

/// Captures the main display and feeds frames to a WebRTC video source without copying pixels.
///
/// Mutable state is confined to `queue`, which is also the ScreenCaptureKit sample queue.
final class ScreenCapturer: NSObject, SCStreamOutput, SCStreamDelegate, @unchecked Sendable {
  private let source: RTCVideoSource
  private let capturer = RTCVideoCapturer()
  private let queue = DispatchQueue(label: "dev.rdesk.spike.capture", qos: .userInteractive)
  private let onStop: @Sendable (String) -> Void

  private var lastFrame: RTCCVPixelBuffer?
  private var lastSentNs: Int64 = 0
  private var frameCount = 0
  private var repeatTimer: DispatchSourceTimer?

  @MainActor private var stream: SCStream?

  init(source: RTCVideoSource, onStop: @escaping @Sendable (String) -> Void) {
    self.source = source
    self.onStop = onStop
  }

  @MainActor
  func start(_ preset: Preset) async throws {
    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    guard let display = content.displays.first(where: { $0.displayID == CGMainDisplayID() }) else {
      throw ProbeError("main display not found")
    }
    let filter = SCContentFilter(display: display, excludingWindows: [])
    let stream = SCStream(filter: filter, configuration: Self.configuration(preset, filter), delegate: self)
    try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
    try await stream.startCapture()
    self.stream = stream
    queue.async { self.startRepeatTimer() }
  }

  @MainActor
  func stop() async {
    let stream = self.stream
    self.stream = nil
    queue.async {
      self.repeatTimer?.cancel()
      self.repeatTimer = nil
      self.lastFrame = nil
    }
    try? await stream?.stopCapture()
  }

  /// Frames delivered by ScreenCaptureKit since the previous call; repeated frames are not counted.
  func takeFrameCount() -> Int {
    queue.sync {
      defer { frameCount = 0 }
      return frameCount
    }
  }

  private static func configuration(_ preset: Preset, _ filter: SCContentFilter) -> SCStreamConfiguration {
    let scale = CGFloat(filter.pointPixelScale)
    let native = CGSize(width: filter.contentRect.width * scale, height: filter.contentRect.height * scale)
    let ratio = preset.maxSide == 0 ? 1 : min(1, CGFloat(preset.maxSide) / max(native.width, native.height))
    // 4:2:0 needs even dimensions.
    let even = { (value: CGFloat) in Int((value * ratio / 2).rounded()) * 2 }

    let config = SCStreamConfiguration()
    config.width = even(native.width)
    config.height = even(native.height)
    config.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(preset.fps))
    config.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    config.colorMatrix = CGDisplayStream.yCbCrMatrix_ITU_R_709_2
    config.colorSpaceName = CGColorSpace.sRGB
    config.queueDepth = 5
    config.showsCursor = true
    return config
  }

  /// ScreenCaptureKit sends nothing while the screen is static. Repeating the last frame lets a
  /// new viewer get a picture and gives the encoder something to answer keyframe requests with.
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

  private func send(_ buffer: RTCCVPixelBuffer, at timeNs: Int64) {
    lastSentNs = timeNs
    source.capturer(capturer, didCapture: RTCVideoFrame(buffer: buffer, rotation: ._0, timeStampNs: timeNs))
  }

  private static func hostTimeNs() -> Int64 {
    CMTimeConvertScale(CMClockGetTime(CMClockGetHostTimeClock()), timescale: 1_000_000_000, method: .default).value
  }

  // MARK: SCStreamOutput, called on `queue`

  func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
    guard type == .screen, sample.isValid,
      let info = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false)
        as? [[SCStreamFrameInfo: Any]],
      let status = info.first?[.status] as? Int, status == SCFrameStatus.complete.rawValue,
      let pixels = sample.imageBuffer
    else { return }
    let time = CMTimeConvertScale(sample.presentationTimeStamp, timescale: 1_000_000_000, method: .default)
    let buffer = RTCCVPixelBuffer(pixelBuffer: pixels)
    lastFrame = buffer
    frameCount += 1
    send(buffer, at: time.value)
  }

  // MARK: SCStreamDelegate

  func stream(_ stream: SCStream, didStopWithError error: any Error) {
    let error = error as NSError
    onStop("\(error.domain) \(error.code): \(error.localizedDescription)")
  }
}

struct ProbeError: LocalizedError {
  let errorDescription: String?
  init(_ message: String) { errorDescription = message }
}
