// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Media",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Media", targets: ["Media"])
  ],
  dependencies: [
    .package(path: "../AgentCore"),
    .package(path: "../Capture"),
    .package(path: "../RDProto"),
    // libwebrtc M159 (ADR-0012). Every WebRTC call stays in this package.
    .package(url: "https://github.com/stasel/WebRTC.git", exact: "159.0.0"),
  ],
  targets: [
    .target(
      name: "Media",
      dependencies: [
        "AgentCore", "Capture", "RDProto",
        .product(name: "WebRTC", package: "WebRTC"),
      ]),
    .testTarget(name: "MediaTests", dependencies: ["Media", .product(name: "WebRTC", package: "WebRTC")]),
  ]
)
