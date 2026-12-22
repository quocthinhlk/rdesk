// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Clipboard",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "Clipboard", targets: ["Clipboard"])
  ],
  dependencies: [
    .package(path: "../AgentCore")
  ],
  targets: [
    // NSPasteboard behind AgentCore's ClipboardAccess. Plain text only (docs/PROTOCOL.md §2.8).
    .target(name: "Clipboard", dependencies: ["AgentCore"]),
    .testTarget(name: "ClipboardTests", dependencies: ["Clipboard"]),
  ]
)
