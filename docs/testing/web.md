# Kiểm thử web client

## Unit (Vitest)

`pnpm -C web test` chạy mọi project trong `web/` (không cần server):

| Gói | Nội dung |
|---|---|
| `packages/api-client` | Header `X-RDesk-Request` cho request không phải GET, `credentials: same-origin`, phân tích problem+json thành `ApiError{status, code, detail}`, `Retry-After`, lỗi mạng (status 0), sự kiện `unauthenticated` chỉ với 401 `unauthenticated` |
| `packages/session-core` | `ViewerConnection` với WebSocket và đồng hồ giả: envelope, `SubscribeDevices` sau mỗi lần mở, Ping 20 giây, backoff 0,5 → 8 giây ±20 %, 4429 chờ ≥ 30 giây, dừng hẳn với 4401/4403/4409, phát hiện socket im lặng |
| `apps/viewer` | Store thiết bị (gộp REST với `DevicePresence`, giữ presence mới hơn khi REST về trễ), định dạng thời gian và User-Agent |

## Trình duyệt (Playwright)

Chạy trên stack e2e: Caddy (`deploy/Caddyfile.dev`) phục vụ `web/apps/viewer/dist` tại `http://localhost:8088` và
reverse proxy `/v1` (cả WebSocket) tới server, cùng origin như production.

```
cp .env.example .env            # lần đầu; điền POSTGRES_PASSWORD, RDESK_DATA_KEY, RDESK_TURN_SECRET
task e2e:up                     # build viewer, dựng compose rdesk-e2e, enroll fakeagent
pnpm -C web/apps/viewer exec playwright install chromium   # lần đầu
pnpm -C web e2e                 # mọi test
pnpm -C web e2e --grep devices  # chỉ màn hình thiết bị
task e2e:down
```

- Project `chromium` luôn chạy; project `edge` (`channel: msedge`) tự bật khi máy có Microsoft Edge (`E2E_EDGE=0` để tắt).
- Mã TOTP tính bằng otplib từ secret dev cố định (`--totp-secret` ở bootstrap). Server chỉ nhận mỗi bước 30 giây một lần,
  nên bước đã dùng được ghi vào `.e2e/playwright-totp-step`; test có thể phải chờ tới bước kế tiếp.
- Test thiết bị dừng fakeagent nền của `e2e:up`, tự chạy fakeagent riêng (thường và `--simulate-sleep`), rồi trả lại fakeagent nền khi xong.
- Overlay e2e đặt `RDESK_PRESENCE_TIMEOUT=15s`, `RDESK_AGENT_HEARTBEAT=5s`, `RDESK_LOGIN_RATE=200/1m` để test nhanh và không bị rate limit.
- Ảnh chụp màn hình lưu ở `.e2e/screenshots/<project>-<tên>.png`.

| File | Kịch bản |
|---|---|
| `e2e/auth.e2e.ts` | Đăng nhập + TOTP (dán cả mã), cookie HttpOnly và không có gì trong web storage, reload vẫn đăng nhập, không lỗi CSP; sai mật khẩu; sai TOTP; mã recovery; đăng xuất bằng bàn phím; quay lại trang đã mở sau khi đăng nhập |
| `e2e/devices.e2e.ts` | OFFLINE khi dừng agent, ONLINE ≤ 5 giây; Connect tạo phiên; trình duyệt thứ hai nhận 409, takeover bằng TOTP; Disconnect; OFFLINE ≤ timeout + 5 giây; SLEEP ngay khi simulate-sleep; chỉ báo "Đang kết nối lại…"; trạng thái rỗng |

## Môi trường dev

| Lệnh | Địa chỉ | Ghi chú |
|---|---|---|
| `task dev:server` + `task dev:web` | `http://localhost:5173` | Vite proxy `/v1` (cả WS) tới `RDESK_API_TARGET` (mặc định `:8080`) |
| `task dev:caddy` | `http://localhost:8088` | Build rồi phục vụ `dist` bằng Caddy trong Docker, proxy tới server chạy trên máy host |

Server chỉ nhận `Origin` bằng `RDESK_PUBLIC_URL`. Hai proxy dev đổi **đúng origin của chính nó** thành `RDESK_PUBLIC_URL`
(Vite: so với header `Host`; Caddy: regex neo `^…$`); origin khác được chuyển nguyên và vẫn bị server từ chối `403 origin_rejected`.
Cookie `__Host-rdesk_session` có `Secure`; Chrome và Edge chấp nhận cookie này trên `http://localhost`.
