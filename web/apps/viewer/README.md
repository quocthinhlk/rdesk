# viewer

Web client RDesk (Vite + React 19 + React Router + TanStack Query + Zustand).

| Route                       | Màn hình                                                            |
| --------------------------- | ------------------------------------------------------------------- |
| `/login`                    | Email + mật khẩu                                                    |
| `/login/totp`               | Mã TOTP 6 số (hoặc mã khôi phục)                                    |
| `/`                         | Danh sách thiết bị, presence realtime, Connect/Disconnect, takeover |
| `/devices/:id/session/:sid` | Chỗ giữ cho màn hình điều khiển (P13)                               |

- Chuỗi giao diện: `src/strings/en.ts` (mọi chữ hiển thị bằng tiếng Anh, CLAUDE.md §8).
- Trạng thái realtime chỉ đi qua `ViewerConnection` (`@rdesk/session-core`); TanStack Query chỉ tải lần đầu và tải lại khi WebSocket nối lại.
- Không có inline script (CSP `script-src 'self'`); theme tối đặt sẵn trên `<html>`, chỉ lưu lựa chọn theme trong `localStorage`.
- Chạy: `task dev:web` (Vite, :5173) hoặc `task dev:caddy` (dist qua Caddy, :8088). Kiểm thử: [docs/testing/web.md](../../../docs/testing/web.md).
