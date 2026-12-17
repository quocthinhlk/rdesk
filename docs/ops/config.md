# Cấu hình server

Server đọc cấu hình từ biến môi trường `RDESK_*` (gói `internal/platform/config`). Khi thiếu biến bắt buộc
hoặc giá trị sai, server dừng ngay và liệt kê **mọi** lỗi trong một thông báo. Lúc khởi động, server log
cấu hình với các secret đã che (`[REDACTED]`).

> Bộ prompt có nhắc tới "Phụ lục D (biến môi trường)", nhưng phụ lục này chưa được cung cấp. Bảng dưới
> do P05 tự đặt. Khi có Phụ lục D, cần đối chiếu và sửa cho khớp.

| Biến | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `RDESK_ENV` | | `prod` | `dev` hoặc `prod`. `dev` cho phép `http://localhost` và tắt HSTS. Từ P06, `dev` còn cho phép `--totp-secret`. |
| `RDESK_LOG_LEVEL` | | `info` | `debug`, `info`, `warn`, `error`. |
| `RDESK_HTTP_ADDR` | | `:8080` | Cổng public (REST và WS), đặt sau Caddy. |
| `RDESK_METRICS_ADDR` | | `127.0.0.1:9090` | Cổng `/metrics` (Prometheus). **Không public ra Internet.** |
| `RDESK_PUBLIC_URL` | ✔ | | Origin mà trình duyệt dùng, ví dụ `https://rdesk.example.com`. Không có path. Phải dùng https, trừ `http://localhost` khi `RDESK_ENV=dev`. Header `Origin` được so khớp với giá trị này. |
| `RDESK_TRUSTED_PROXIES` | | (trống) | Danh sách IP/CIDR, phân cách bằng dấu phẩy. Chỉ khi request đến từ các địa chỉ này, server mới đọc `X-Forwarded-For`. Production: địa chỉ của Caddy (mạng Docker). |
| `RDESK_REQUEST_TIMEOUT` | | `30s` | Thời gian tối đa cho mỗi request REST. Không áp dụng cho WebSocket. |
| `RDESK_DATABASE_URL` | ✔ (secret) | | `postgres://user:pass@host:5432/db?sslmode=...`. Không bao giờ được log. |
| `RDESK_DATABASE_MAX_CONNS` | | `10` | Số kết nối tối đa của pool. |
| `RDESK_DATA_KEY` | ✔ (secret) | | 32 byte ở dạng base64 (`openssl rand -base64 32`). Là khóa AES-256-GCM cho secret lưu trong DB (TOTP). **Mất khóa này thì mọi TOTP phải đăng ký lại.** |
| `RDESK_SESSION_IDLE_TTL` | | `2h` | Phiên web hết hạn sau khoảng thời gian không hoạt động này. |
| `RDESK_SESSION_ABSOLUTE_TTL` | | `24h` | Tuổi tối đa của phiên web. Phải lớn hơn hoặc bằng idle TTL. |
| `RDESK_LOGIN_RATE` | | `10/1m` | Giới hạn số lần thử login/TOTP, dạng `<số lần>/<khoảng thời gian>`, tính riêng theo IP và theo tài khoản. |

Thời lượng viết theo cú pháp Go (`90s`, `15m`, `2h`).

## Môi trường dev

`task up` build image, chạy Postgres, chạy `migrate up` (một lần), rồi chạy server tại `127.0.0.1:8080`.
`/metrics` có ở `127.0.0.1:9090` và chỉ bind vào loopback của máy. Biến lấy từ `.env` ở thư mục gốc
(xem `.env.example`); trong compose, `RDESK_DATABASE_URL` được ghép từ các biến `POSTGRES_*`.

`task dev:server` chạy server trực tiếp trên máy với `.env`. Có thể chạy lệnh khác, ví dụ
`task dev:server -- migrate status`.

## Lệnh

```
server serve [--role=all|api|gateway]   # tắt êm trong 15 giây khi nhận SIGTERM
server migrate up|down|status           # down lùi một migration
server admin bootstrap --email E --org-name N [--totp-secret S]
server admin user reset-password --email E
server admin user reset-totp --email E [--totp-secret S]
server admin user sessions revoke-all --email E
server version
```

Các lệnh `admin` đọc mật khẩu từ stdin: trên terminal thì không hiện ký tự và hỏi lại lần hai,
còn khi chạy trong script thì đọc từng dòng. Trong `task up`, có thể chạy:
`docker compose --env-file .env -f deploy/docker-compose.dev.yml run --rm migrate admin bootstrap --email … --org-name …`
(thêm `-T` khi đưa dữ liệu vào stdin qua pipe). Chi tiết bảo mật xem [docs/security/auth.md](../security/auth.md).

`--role=api` chỉ phục vụ REST, `--role=gateway` chỉ phục vụ WebSocket. Mọi role đều có `/healthz` và
`/readyz`. Phase 1 dùng `all`.
