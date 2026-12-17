# platform

Hạ tầng dùng chung, không chứa nghiệp vụ. Mỗi gói là một thư mục con:

| Gói | Vai trò |
|---|---|
| config | Đọc cấu hình từ biến môi trường (caarlos0/env) |
| db | Pool pgx, transaction |
| bus | Phát sự kiện giữa các module |
| presence | Trạng thái online của thiết bị |
| clock | Thời gian, thay được trong test |
| ids | Sinh UUIDv7 |
| crypto | Băm token, AES-GCM, ký và xác minh |
| httpx | Middleware, lỗi RFC 9457 |
| wsx | Tiện ích WebSocket |
| ratelimit | Giới hạn tần suất |
