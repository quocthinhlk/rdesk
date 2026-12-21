import Testing

@testable import Capture

@Suite struct CaptureSizeTests {
  @Test func scalesTheLongestSideDown() {
    let retina = CaptureSize(width: 3024, height: 1964)
    #expect(CaptureSize.fitting(native: retina, maxSide: 1920) == CaptureSize(width: 1920, height: 1246))
    #expect(CaptureSize.fitting(native: retina, maxSide: 1280) == CaptureSize(width: 1280, height: 830))
  }

  @Test func keepsNativeWhenAskedOrAlreadySmall() {
    let display = CaptureSize(width: 1440, height: 900)
    #expect(CaptureSize.fitting(native: display, maxSide: 0) == display)
    #expect(CaptureSize.fitting(native: display, maxSide: 1920) == display)
  }

  @Test func alwaysEven() {
    let odd = CaptureSize.fitting(native: CaptureSize(width: 1367, height: 769), maxSide: 0)
    #expect(odd == CaptureSize(width: 1366, height: 768))
    let portrait = CaptureSize.fitting(native: CaptureSize(width: 1080, height: 1920), maxSide: 1280)
    #expect(portrait == CaptureSize(width: 720, height: 1280))
  }
}
