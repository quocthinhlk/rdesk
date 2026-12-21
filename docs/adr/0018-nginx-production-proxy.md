# ADR-0018: nginx của máy chủ làm reverse proxy ở production

- Trạng thái: Chấp nhận
- Ngày: 2026-12-22
- Thay một phần: CLAUDE.md §2 và §3 (Caddy làm TLS ở production)

## Bối cảnh

VPS chạy RDesk đã có nginx giữ cổng 80 và 443 cho các website khác. Caddy không thể dùng chung hai cổng này.

## Quyết định

- nginx của máy chủ kết thúc TLS, phục vụ bản build của viewer và chuyển `/v1/` (REST, WebSocket) tới server Go tại
  `127.0.0.1:8090`. Header bảo mật giữ giống `deploy/Caddyfile.dev`, thêm HSTS.
- Chứng chỉ lấy từ Let's Encrypt bằng certbot (webroot). Khi gia hạn, hook nạp lại nginx và khởi động lại coturn.
- coturn chạy bằng host network theo [ADR-0011](0011-turn-transport.md): 3478 (UDP, TCP) và 5349 (TLS). Chưa có TURN ở 443.
- Môi trường dev và e2e vẫn dùng Caddy.

## Hệ quả

- Không ảnh hưởng các website khác trên VPS và không cần thêm IP.
- Có hai cấu hình proxy (Caddy cho dev, nginx cho production): đổi CSP thì phải sửa cả hai.
- Nếu P01 cho thấy cần TURN ở 443, nginx có sẵn có thể định tuyến theo SNI như ADR-0011 đề xuất.
