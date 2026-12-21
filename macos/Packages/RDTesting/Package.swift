// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "RDTesting",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "RDTesting", targets: ["RDTesting"]),
  ],
  targets: [
    .target(name: "RDTesting"),
    .testTarget(name: "RDTestingTests", dependencies: ["RDTesting"]),
  ]
)