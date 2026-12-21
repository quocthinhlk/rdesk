# Architecture Decision Records

Mỗi ADR gồm ba phần: Bối cảnh, Quyết định, Hệ quả. Muốn đổi một quyết định đã chấp nhận thì viết ADR mới thay thế, không sửa ADR cũ.

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-go-modular-monolith.md) | Server Go dạng modular monolith | Chấp nhận |
| [0002](0002-postgresql-org-id.md) | PostgreSQL, `org_id` ở mọi bảng nghiệp vụ | Chấp nhận |
| [0003](0003-native-swift-agent.md) | Agent Swift native dùng libwebrtc | Chấp nhận |
| [0004](0004-device-key-challenge.md) | Khóa thiết bị P-256 và challenge-response | Chấp nhận |
| [0005](0005-webrtc-p2p-turn.md) | WebRTC P2P hoặc TURN, file qua DataChannel | Chấp nhận |
| [0006](0006-session-cookie-totp.md) | Session cookie và TOTP bắt buộc | Chấp nhận |
| [0007](0007-openapi-protobuf.md) | OpenAPI cho REST, Protobuf cho realtime | Chấp nhận |
| [0008](0008-framework-free-session-core.md) | `session-core` không phụ thuộc framework | Chấp nhận |
| [0009](0009-single-session-takeover.md) | Một phiên mỗi thiết bị, có takeover | Chấp nhận |
| [0010](0010-cli-admin.md) | Quản trị bằng CLI, chưa có admin UI | Thay một phần bởi 0015 |
| [0011](0011-turn-transport.md) | Cấu hình TURN | **Nháp**, chờ số đo P01 |
| [0012](0012-libwebrtc-package.md) | Gói libwebrtc và preset video | **Nháp**, chờ số đo P02 |
| [0013](0013-secure-enclave-keychain.md) | Khóa thiết bị P-256, Secure Enclave và Keychain | Thay một phần bởi 0017 |
| [0014](0014-tcc-permissions.md) | Quyền TCC Screen Recording và Accessibility cho helper | Chấp nhận |
| [0015](0015-accounts-platform-admin.md) | Username, mỗi người một organization, quản trị viên và trang /admin | Chấp nhận |
| [0016](0016-token-bounds-device-access.md) | Hạn token là hạn truy cập của Mac, 1 token = 1 Mac | Chấp nhận |
| [0017](0017-macos-agent-process-model.md) | App Mac: helper LaunchAgent theo yêu cầu, XPC có kiểm chữ ký, khoá ở login keychain | Chấp nhận |
| [0018](0018-nginx-production-proxy.md) | nginx của máy chủ làm reverse proxy ở production | Chấp nhận |
