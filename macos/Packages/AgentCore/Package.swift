// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "AgentCore",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "AgentCore", targets: ["AgentCore"])
  ],
  dependencies: [
    .package(path: "../RDProto")
  ],
  targets: [
    // Depends only on protocols: no AppKit, no ScreenCaptureKit (CLAUDE.md §8).
    .target(name: "AgentCore", dependencies: ["RDProto"]),
    .testTarget(name: "AgentCoreTests", dependencies: ["AgentCore"]),
  ]
)
