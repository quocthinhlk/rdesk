# ADR-0007: OpenAPI cho REST, Protobuf cho realtime

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Ba thành phần viết bằng ba ngôn ngữ phải hiểu cùng một giao thức. Viết tay ở ba nơi chắc chắn sẽ lệch nhau.

## Quyết định

- REST định nghĩa trong `api/openapi.yaml`. Sinh server bằng `oapi-codegen` (strict server) và client bằng `openapi-typescript` + `openapi-fetch`.
- WebSocket và DataChannel định nghĩa bằng Protobuf trong `proto/rdesk/v1`, quản lý bằng `buf`. Sinh code cho Go, TypeScript (`protobuf-es`) và Swift (`swift-protobuf`).
- Mỗi frame WebSocket là một message binary có `version`, `msg_id`, `correlation_id`, `ts_unix_ms`.
- Code sinh được commit. CI chạy `task gen` và fail nếu có diff.

## Hệ quả

- Lỗi lệch giao thức lộ ra lúc build thay vì lúc chạy.
- Thay đổi contract phải pass `buf breaking` và cập nhật đủ cả ba phía trong cùng thay đổi.
- Protobuf binary khó đọc khi debug, nên cần công cụ giải mã trong `fakeagent` hoặc log debug.
