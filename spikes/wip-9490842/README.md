# WIP từ commit 9490842 ("update code")

Code trong thư mục này **không build được** (117 lỗi TypeScript trong `session-core`, lỗi cú pháp ở
`session-screen.tsx`, 7 Swift package lỗi manifest hoặc compile) nên đã được gỡ khỏi build ở Đợt 1.
Đường dẫn bên trong giữ nguyên cấu trúc gốc của repo.

- File mới của commit được chuyển nguyên trạng vào đây.
- `macos/Apps/RDesk/RDeskApp.swift`, `macos/project.yml`, `web/packages/session-core/{package.json,src/index.ts}`
  là bản của commit 9490842; bản trong repo đã trả về trạng thái trước commit đó.
- `pnpm-lock.yaml` ở gốc repo là file lạc (workspace web dùng `web/pnpm-lock.yaml`).

Đợt 2 (app Mac) và Đợt 3 (capture, WebRTC, input, clipboard, file) viết lại phần này có test,
có thể tham khảo ý tưởng ở đây. Không import code trong thư mục này vào production.
