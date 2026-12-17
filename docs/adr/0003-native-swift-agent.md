# ADR-0003: Agent Swift native dùng libwebrtc

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Agent trên Mac phải capture màn hình với độ trễ thấp, encode bằng phần cứng, điều khiển chuột và phím, đọc clipboard và giữ khóa trong Secure Enclave. Các framework đa nền tảng phải đi vòng qua native cho hầu hết việc này.

## Quyết định

- Viết bằng Swift 6 (strict concurrency), dùng SwiftUI và AppKit, hỗ trợ macOS 14 trở lên, build universal.
- Gồm hai tiến trình: `RDesk.app` là UI trên menu bar; `RDeskSessionHelper` là LaunchAgent lo kết nối, capture, media và input. Hai bên nói chuyện qua `NSXPCConnection`.
- Media dùng ScreenCaptureKit, VideoToolbox H.264 và libwebrtc. Gói libwebrtc được chọn ở [ADR-0012](0012-libwebrtc-package.md).
- `AgentCore` chỉ phụ thuộc vào protocol, không import AppKit hay ScreenCaptureKit, để test được mà không cần màn hình hay quyền TCC.
- Project sinh bằng XcodeGen từ `macos/project.yml`.

## Hệ quả

- Spike P02 cho thấy pipeline này đạt p50 63 đến 113 ms trên một máy.
- Phụ thuộc vào một gói libwebrtc build sẵn, nên phải ghim version và kiểm tra lại mỗi lần nâng.
- Quyền Screen Recording gắn với chữ ký code, nên mọi bản build dùng thật phải ký bằng một identity cố định.
- File `.xcodeproj` không được commit: đó là sản phẩm build sinh lại được từ `project.yml`.
