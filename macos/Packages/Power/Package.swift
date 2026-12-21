// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Power",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Power", targets: ["Power"])
  ],
  targets: [
    // IOKit power management: keep the Mac awake, learn when it sleeps and wakes. No AppKit, so the
    // LaunchAgent helper can use it.
    .target(name: "Power"),
    .testTarget(name: "PowerTests", dependencies: ["Power"]),
  ]
)
