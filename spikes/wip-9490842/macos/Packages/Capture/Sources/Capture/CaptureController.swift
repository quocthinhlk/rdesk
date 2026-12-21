import Foundation
import ScreenCaptureKit

/// Manages screen capture via SCShareableContent + SCStream.
/// - Creates SCContentFilter to exclude the app's own window.
/// - Emits RTCCVPixelBuffer + CMTimestamps to the media pipeline.
/// - Handles loss of permission (→ .permissions_missing) and display changes.
public actor ScreenCaptureController: Sendable {
  // MARK: - Properties

  public private(set) var status: CaptureStatus = .notConfigured
  public private(set) var currentPreset: CapturePreset?

  private var stream: SCStream?
  private var contentFilter: SCContentFilter?
  private var pixelBufferHandler: ((CMVideoBuffer, CMTime) -> Void)?

  // MARK: - Status

  public enum CaptureStatus: Sendable {
    case notConfigured
    case configuring
    case capturing
    case permissionsMissing
    case stopped
  }

  // MARK: - Configuration

  /// Start capture with the given preset and content filter based on the app's excluded window.
  /// - Parameters:
  ///   - preset: determines fps, bitrate, minFrameInterval
  ///   - excludedWindowIDs: CGWindowListOption to exclude (typically the app's own window)
  ///   - onPixelBuffer: callback receiving (CVImageBuffer, CMTime)
  public func start(
    with preset: CapturePreset,
    excluding excludedWindowIDs: [Int] = [],
    onPixelBuffer: @escaping (CMVideoBuffer, CMTime) -> Void
  ) async {
    currentPreset = preset
    status = .configuring

    // 1. Create shareable content
    let shareableContent = await SCShareableContent.create { continuation in
      // Enumerate screens, exclude windows
      let options = SCShareableContent.Options()
      if !excludedWindowIDs.isEmpty {
        options.excludedWindows = excludedWindowIDs.map { CGWindowID($0) }
      }
      // Simplified: capture all screens minus excluded
      continuation.yield(
        SCShareableContent(
          systemScreen: SCShareableContent.Flag(rawValue: 1),
          options: options
        )
      )
      continuation.finish()
    }

    guard !shareableContent.systemScreens.isEmpty else {
      status = .permissionsMissing
      return
    }

    // 2. Build configuration from preset
    let config = SCStreamConfiguration()
    config.capturingScreen = shareableContent.systemScreens.first
    config.minimumFrameInterval = preset.minimumFrameInterval
    config.queueDepth = 4
    config.pixelFormat = kCVPixelFormatType_420YpCbCr8BiLevel

    // 3. Create stream
    do {
      stream = try SCStream(
        configuration: config,
        delegate: self,
        delegateQueue: nil
      )
      // Set content filter to exclude our own window
      if !excludedWindowIDs.isEmpty {
        let excluded = excludedWindowIDs.map { CGWindowID($0) }
        contentFilter = SCContentFilter.excludingWindows(excluded)
        stream?.contentFilter = contentFilter
      }

      // 4. Start running
      stream?.addPixelBufferDelegate(self, queue: nil)
      try stream?.startCapture()
      status = .capturing
    } catch {
      status = .permissionsMissing
    }
  }

  /// Stop the stream and release resources.
  public func stop() {
    stream?.stopCapture()
    stream = nil
    contentFilter = nil
    currentPreset = nil
    status = .stopped
  }
}

/// Extension: SCStreamDelegate
extension ScreenCaptureController: SCStreamDelegate {
  public func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of sampleBufferType: SCStreamSampleBufferType) {
    // Convert to CVImageBuffer and forward
    guard let imageBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    let timestamp = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
    pixelBufferHandler?(imageBuffer, timestamp)
  }

  public func stream(_ stream: SCStream, didStopOutput sampleBuffer: CMSampleBuffer?, of sampleBufferType: SCStreamSampleBufferType) {
    status = .stopped
  }

  public func stream(_ stream: SCStream, didInvalidateWithError error: Error?) {
    if let error = error as? SCError {
      // Permission-related errors map to .permissions_missing
      status = .permissionsMissing
    } else {
      status = .stopped
    }
  }
}

// Extension: CVImageBuffer to pixel buffer (toll-free bridging)
extension ScreenCaptureController: CVImageBufferDelegate {
  public func pixelBuffer(_ pixelBuffer: CVImageBuffer, didOutputAt time: CMTime) {}
}

// MARK: - CGWindowID Helper

private struct CGWindowID: Hashable {
  let value: Int
  init(_ id: Int) { self.value = id }
}
