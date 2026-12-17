// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "RDProto",
  platforms: [.macOS(.v14)],
  products: [
    .library(name: "RDProto", targets: ["RDProto"])
  ],
  dependencies: [
    // Must match the protoc-gen-swift version in proto/buf.gen.yaml.
    .package(url: "https://github.com/apple/swift-protobuf.git", exact: "1.44.0")
  ],
  targets: [
    // Generated from proto/ by `task gen`; do not edit.
    .target(name: "RDProto", dependencies: [.product(name: "SwiftProtobuf", package: "swift-protobuf")]),
    .testTarget(name: "RDProtoTests", dependencies: ["RDProto"]),
  ]
)
