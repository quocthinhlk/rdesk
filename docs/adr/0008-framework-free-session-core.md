# ADR-0008: `session-core` không phụ thuộc framework

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Logic phiên điều khiển gồm signaling, WebRTC, ánh xạ input và truyền file. Đây là phần khó test nhất của web client. Nếu nó trộn với component React thì chỉ test được qua trình duyệt.

## Quyết định

- Gói `web/packages/session-core` chứa toàn bộ logic phiên bằng TypeScript thuần và không được import React.
- UI dùng nó qua một lớp mỏng (hook, store Zustand) trong `apps/viewer`.
- Biome chặn import `react` và `react-dom` trong `session-core`.

## Hệ quả

- Test được bằng Vitest với WebRTC và WebSocket giả, không cần trình duyệt.
- Sau này có thể dùng lại cho client khác mà không kéo theo React.
- Phải thiết kế API dạng sự kiện hoặc store có thể subscribe, thay vì dựa vào vòng đời component.
