// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Capture",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Capture", targets: ["Capture"])
  ],
  targets: [
    // ScreenCaptureKit capture of the main display (needs Screen Recording). No WebRTC, no AppKit:
    // frames leave as CVPixelBuffers through a callback.
    .target(name: "Capture"),
    .testTarget(name: "CaptureTests", dependencies: ["Capture"]),
  ]
)
