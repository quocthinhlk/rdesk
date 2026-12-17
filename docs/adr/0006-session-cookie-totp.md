# ADR-0006: Session cookie và TOTP bắt buộc

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Ai đăng nhập được web client là điều khiển được Mac. Trình duyệt chạy trên laptop công ty, một máy không hoàn toàn của người dùng.

## Quyết định

- Đăng nhập bằng mật khẩu (Argon2id) và TOTP bắt buộc.
- Phiên web dùng cookie `__Host-rdesk_session` với `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`. Server lưu SHA-256 của token.
- Request REST không phải GET phải có header `X-RDesk-Request: 1`. Mọi request đổi trạng thái và mọi WS upgrade từ trình duyệt đều được kiểm tra Origin.
- Takeover một phiên đang chạy phải nhập lại TOTP.

## Hệ quả

- JavaScript không đọc được token, nên XSS không lấy cắp được phiên.
- Header bắt buộc cộng với kiểm tra Origin chặn CSRF mà không cần CSRF token.
- Mất thiết bị TOTP là không đăng nhập được; Phase 1 khôi phục bằng CLI trên server.
- Cookie `__Host-` bắt buộc HTTPS, nên môi trường dev cũng phải chạy TLS.
