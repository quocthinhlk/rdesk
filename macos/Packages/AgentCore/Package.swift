// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "AgentCore",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "AgentCore", targets: ["AgentCore"])
  ],
  targets: [
    // Depends only on protocols: no AppKit, no ScreenCaptureKit (CLAUDE.md §8).
    .target(name: "AgentCore"),
    .testTarget(name: "AgentCoreTests", dependencies: ["AgentCore"]),
  ]
)
