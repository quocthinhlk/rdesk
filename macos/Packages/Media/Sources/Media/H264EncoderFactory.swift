import Foundation
@preconcurrency import WebRTC

/// H.264 only, through VideoToolbox (no B-frames: WebRTC's encoder never makes them).
///
/// Browsers usually answer with level 3.1, which only covers 1280x720 at 30 fps. Level 5.2 covers
/// 4096x2304 at 60 fps. Decoders read the real level from the SPS, so raising it here is safe (ADR-0012).
final class H264EncoderFactory: NSObject, RTCVideoEncoderFactory {
  private static let level = "34"  // 5.2
  private static let profiles = ["640c", "42e0"]  // constrained high, constrained baseline

  func supportedCodecs() -> [RTCVideoCodecInfo] {
    Self.profiles.map { profile in
      RTCVideoCodecInfo(
        name: kRTCVideoCodecH264Name,
        parameters: [
          "profile-level-id": profile + Self.level,
          "level-asymmetry-allowed": "1",
          "packetization-mode": "1",
        ])
    }
  }

  func createEncoder(_ info: RTCVideoCodecInfo) -> (any RTCVideoEncoder)? {
    var parameters = info.parameters
    if let id = parameters["profile-level-id"], id.count == 6 {
      parameters["profile-level-id"] = id.prefix(4) + Self.level
    }
    return RTCVideoEncoderH264(codecInfo: RTCVideoCodecInfo(name: info.name, parameters: parameters))
  }
}

/// The process-wide peer connection factory.
enum WebRTCEnvironment {
  static let factory: RTCPeerConnectionFactory = {
    // Tells the browser to show each frame as soon as it is decoded instead of smoothing over
    // network jitter (ADR-0012). The API is deprecated without a replacement; check on upgrades.
    RTCInitFieldTrialDictionary(["WebRTC-ForceSendPlayoutDelay": "min_ms:0,max_ms:0"])
    return RTCPeerConnectionFactory(
      encoderFactory: H264EncoderFactory(), decoderFactory: RTCDefaultVideoDecoderFactory())
  }()
}
