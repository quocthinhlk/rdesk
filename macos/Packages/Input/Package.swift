// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Input",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Input", targets: ["Input"])
  ],
  dependencies: [
    .package(path: "../AgentCore"),
    .package(path: "../RDProto"),
  ],
  targets: [
    // Posts the viewer's mouse and keyboard with CGEvent (needs Accessibility). No AppKit.
    .target(name: "Input", dependencies: ["AgentCore", "RDProto"]),
    .testTarget(name: "InputTests", dependencies: ["Input"]),
  ]
)
