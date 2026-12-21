import Testing
@testable import Capture

@Suite struct StreamConfigurationTests {
  // MARK: - Preset sizes

  @Test func smoothPresetFpsAndBitrate() {
    #expect(CapturePreset.smooth.fps == 60)
    #expect(CapturePreset.smooth.bitrateBps == 6_000_000)
  }

  @Test func balancedPresetFpsAndBitrate() {
    #expect(CapturePreset.balanced.fps == 30)
    #expect(CapturePreset.balanced.bitrateBps == 4_000_000)
    #expect(CapturePreset.balanced.maxPixelLength == 1920)
  }

  @Test func sharpPresetFpsAndBitrate() {
    #expect(CapturePreset.sharp.fps == 30)
    #expect(CapturePreset.sharp.bitrateBps == 8_000_000)
    #expect(CapturePreset.sharp.maxPixelLength == 2560)
  }

  // MARK: - ResizeHint keepRatio

  @Test func resizeHintKeepRatioRoundsToEven() {
    // Base 1920x1080 -> ratio 16:9 -> even dimensions
    let (w, h) = ResizeHint.keepRatio.size(for: 1920, baseHeight: 1080)
    #expect(w % 2 == 0)
    #expect(h % 2 == 0)
    #expect(w > 0 && h > 0)
  }

  @Test func resizeHintFitPresetUsesPresetLength() {
    let (w, h) = ResizeHint.fitPreset.size(for: 1920, baseHeight: 1080)
    // fitPreset clamps to preset max length
    #expect(w <= 2560)
    #expect(h <= 1440)
  }
}