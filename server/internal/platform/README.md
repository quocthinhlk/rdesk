# platform

Hạ tầng dùng chung, không chứa nghiệp vụ.

| Gói | Vai trò |
|---|---|
| apperr | Lỗi có `code` ổn định mà service trả về; tầng HTTP/WS dịch sang problem+json hoặc ErrorInfo |
| config | Đọc và kiểm tra biến `RDESK_*` ([docs/ops/config.md](../../../docs/ops/config.md)) |
| log | Logger JSON, `Secret`, `TokenPrefix` |
| db | Pool pgx, migration goose nhúng sẵn |
| ids | UUIDv7 |
| clock | `Clock`, `Fake` cho test |
| crypto | Token có tiền tố, SHA-256, AES-256-GCM, so sánh constant-time |
| bus | Phát và nhận sự kiện (in-memory; sau này Redis/NATS) |
| presence | Trạng thái online của thiết bị (in-memory) |
| ratelimit | Token bucket theo khóa |
| httpx | Router, middleware, ghi lỗi problem+json |
| wsx | Upgrade WebSocket, giới hạn kích thước, keepalive, kiểm tra Origin |
| metrics | Registry Prometheus và metric HTTP |

`bus` và `presence` chỉ được dùng qua interface.
