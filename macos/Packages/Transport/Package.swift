// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Transport",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Transport", targets: ["Transport"])
  ],
  dependencies: [
    .package(path: "../AgentCore"),
    .package(path: "../DeviceIdentity"),
  ],
  targets: [
    // URLSession implementations of AgentCore's WebSocket and HTTP protocols. TLS is always verified.
    .target(name: "Transport", dependencies: ["AgentCore"]),
    // Live tests against a running server (task e2e:up) also enroll a real device key.
    .testTarget(name: "TransportTests", dependencies: ["Transport", "DeviceIdentity"]),
  ]
)
