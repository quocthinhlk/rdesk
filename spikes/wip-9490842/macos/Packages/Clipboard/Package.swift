// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Clipboard",
  platforms: [.macOS(.v14)],
  dependencies: [
    // Local: generated proto types (rdesk.v1 datachannel).
    .package(path: "../../RDProto"),
    // Must match the protoc-gen-swift version in proto/buf.gen.yaml.
    .package(url: "https://github.com/apple/swift-protobuf.git", exact: "1.44.0"),
  ],
  products: [
    .library(name: "Clipboard", targets: ["Clipboard"]),
  ],
  targets: [
    .target(name: "Clipboard", dependencies: [
      .product(name: "RDProto", package: "RDProto"),
      .product(name: "SwiftProtobuf", package: "swift-protobuf"),
    ]),
    .testTarget(name: "ClipboardTests", dependencies: ["Clipboard", "RDProto", "SwiftProtobuf"]),
  ]
)