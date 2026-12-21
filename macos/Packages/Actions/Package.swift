// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Actions",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Actions", targets: ["Actions"]),
  ],
  targets: [
    .target(name: "Actions"),
    .testTarget(name: "ActionsTests", dependencies: ["Actions"]),
  ]
)