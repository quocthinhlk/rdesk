import Foundation
import os.log
import SwiftProtobuf

// MARK: - Video Encoder Factory (VideoToolbox H.264)

/// Creates VTCompressionSession instances and encodes CMVideoBuffer frames
/// into H.264 data packets for WebRTC transmission.
public final class VideoEncoderFactory: NSObject {
  // MARK: - Preset Definitions (from task / docs/poc/P02-media.md)

  private enum Preset: String, Sendable {
    case smooth      // 60 fps / 6 Mbps
    case balanced    // 30 fps / 4 Mbps / max length 1920
    case sharp       // 30 fps / 8 Mbps / max length 2560

    var fps: Int {
      switch self {
      case .smooth: return 60
      case .balanced: return 30
      case .sharp: return 30
      }
    }

    var bitrateBps: UInt64 {
      switch self {
      case .smooth: return 6_000_000
      case .balanced: return 4_000_000
      case .sharp: return 8_000_000
      }
    }

    var maxPixelLength: Int {
      switch self {
      case .smooth: return Int.max / 2
      case .balanced: return 1920
      case .sharp: return 2560
      }
    }
  }

  // MARK: - State

  private var session: VTCompressionSession?
  private var currentPreset: Preset = .balanced
  private var configuredWidth: Int = 1920
  private var configuredHeight: Int = 1080

  // MARK: - Public Configuration

  /// Set up (or re-setup) a VTCompressionSession for the given preset and max dimensions.
  /// Does NOT renegotiate SDP; only configures the encoder.
  public func configure(with preset: Preset, width: Int, height: Int) {
    currentPreset = preset
    configuredWidth = width
    configuredHeight = height

    let encodedSize = CMVideoSize(width: Int32(width), height: Int32(height))

    let status = VTCompressionSessionCreate(
      kCFAllocatorDefault,
      Int32(width), Int32(height),
      kCMVideoCodecType_H264,
      nil,
      kCFAllocatorDefault,
      VTDecompressionSessionErrorCallback(),
      VTCompressionSessionBrowserDelegate(),
      0, // encoderInstance
      &session
    )

    guard status == noErr, session != nil else {
      os_log("VTCompressionSessionCreate failed, status: %d", status)
      return
    }

    // Build compression properties
    var properties: [String: Any] = [
      kVTCompressionPropertiesKey_VideoCodecType: kCMVideoCodecType_H264,
      kVTCompressionPropertiesKey_ExpectedFrameRate: Float64(preset.fps),
      kVTCompressionPropertiesKey_AverageBitRate: preset.bitrateBps,
      kVTCompressionPropertiesKey_MaxKeyFrameInterval: Int32(preset.fps * 2),
      kVTCompressionPropertiesKey_H264Level: kVTH264LevelIdc_40,
      kVTCompressionPropertiesKey_H264ProfileLevelAppendix: kVTH264ProfileLevelAppendix_Baseline,
      kVTCompressionPropertiesKey_RealTime: true,
    ]

    let propStatus = VTCompressionSessionSetProperties(session!, properties as CFDictionary)
    guard propStatus == noErr else {
      os_log("Set properties failed, status: %d", propStatus)
      return
    }

    // Degradation preference: maintain framerate (best-effort)
    let depStatus = VTCompressionSessionSetProperty(
      session!,
      kVTCompressionPropertyKey_DegradationPreference,
      kVTDegradationPreferenceMaintainTemporalQuality
    )
    os_log("Degradation preference set: %@", depStatus == noErr ? "ok" : "failed")
  }

  // MARK: - Frame Encoding

  /// Encode a single CMVideoBuffer frame and return the H.264 byte stream.
  /// - Parameters:
  ///   - pixelBuffer: the source image buffer
  ///   - presentationTime: timestamp in seconds
  /// - Returns: Encoded H.264 data, or nil on failure.
  public func encode(pixelBuffer: CMVideoBuffer, presentationTime: CMTime) -> Data? {
    guard let session = session else { return nil }

    // Ensure the image buffer dimensions match the session config
    // (Could add scaling/resize logic here if needed)

    var flags = VTEncodeImageFlags(kVTEncodeImage_RequirePixelBufferCache)

    var encodedImage: CFData?
    let encodeStatus = VTCompressionSessionEncodeFrame(
      session,
      pixelBuffer,
      CMTimeMake(
        value: Int32(presentationTime.seconds * 1000),
        timescale: 1000
      ),
      nil,
      &flags,
      &encodedImage,
      nil
    )

    guard encodeStatus == noErr, let data = encodedImage else {
      os_log("Frame encode failed, status: %d", encodeStatus)
      return nil
    }

    return data as Data
  }

  // MARK: - Cleanup

  /// Invalidate the compression session.
  public func invalidate() {
    session = nil
  }
}

// MARK: - Convenience Extensions

extension VideoEncoderFactory.Preset {
  /// Convert to CapturePreset used by the Capture package (if needed cross-package)
  func toCapturePreset() -> String {
    switch self {
    case .smooth: return "smooth"
    case .balanced: return "balanced"
    case .sharp: return "sharp"
    }
  }
}