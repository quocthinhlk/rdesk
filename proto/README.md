# proto

Contract realtime: WebSocket (`agent.proto`, `viewer.proto`), signaling (`signal.proto`) và DataChannel (`datachannel.proto`). Giải thích ở [docs/PROTOCOL.md](../docs/PROTOCOL.md).

```sh
task proto:lint       # buf lint
task proto:breaking   # so với HEAD; CI so với nhánh gốc hoặc commit trước
task gen              # sinh code Go, TypeScript, Swift
```

Code sinh ra (đã commit, không sửa tay):

| Ngôn ngữ | Thư mục | Runtime |
|---|---|---|
| Go | `server/gen/proto` | google.golang.org/protobuf |
| TypeScript | `web/packages/proto/src/gen` | @bufbuild/protobuf |
| Swift | `macos/Packages/RDProto/Sources/RDProto/Generated` | swift-protobuf |

`testdata/golden.json` chứa message mẫu do Go mã hóa; test TypeScript và Swift giải mã lại để chắc ba bên hiểu cùng một định dạng. Sau khi đổi message mẫu, chạy `go test ./test/contract -update` trong `server/`.
