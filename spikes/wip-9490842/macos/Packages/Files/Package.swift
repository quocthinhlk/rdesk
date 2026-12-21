// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Files",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Files", targets: ["Files"]),
  ],
  targets: [
    .target(name: "Files"),
    .testTarget(name: "FilesTests", dependencies: ["Files"]),
  ]
)