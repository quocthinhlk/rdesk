// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "Input",
  platforms: [.macOS(.v14)],
  dependencies: [
    // Local: generated proto types (rdesk.v1 datachannel).
    .package(path: "../../RDProto"),
    // Must match the protoc-gen-swift version in proto/buf.gen.yaml.
    .package(url: "https://github.com/apple/swift-protobuf.git", exact: "1.44.0"),
  ],
  products: [
    .library(name: "Input", targets: ["Input"]),
  ],
  targets: [
    .target(name: "Input", dependencies: [
      .product(name: "RDProto", package: "RDProto"),
      .product(name: "SwiftProtobuf", package: "swift-protobuf"),
    ]),
    .testTarget(name: "InputTests", dependencies: ["Input", "RDProto", "SwiftProtobuf"]),
  ]
)