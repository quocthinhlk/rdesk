// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "DeviceIdentity",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "DeviceIdentity", targets: ["DeviceIdentity"])
  ],
  dependencies: [
    .package(path: "../AgentCore")
  ],
  targets: [
    // The device key (ADR-0004, ADR-0013): Secure Enclave first, a Keychain software key otherwise.
    .target(name: "DeviceIdentity", dependencies: ["AgentCore"]),
    .testTarget(name: "DeviceIdentityTests", dependencies: ["DeviceIdentity"]),
  ]
)
