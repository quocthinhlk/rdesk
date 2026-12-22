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
| `RDESK_ENROLL_RATE` | | `10/1m` | Giới hạn số request tới `POST /v1/agent/enroll` và `/enroll/preview`, tính theo IP (hai endpoint chung một bộ đếm). |
| `RDESK_LOGIN_RATE` | | `10/1m` | Giới hạn số lần thử login/TOTP, dạng `<số lần>/<khoảng thời gian>`, tính riêng theo IP và theo tài khoản. |

### Gateway và phiên điều khiển (P08)

| Biến | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `RDESK_AGENT_HEARTBEAT` | | `20s` | Chu kỳ heartbeat server báo cho agent trong `AuthOk`. Phải nhỏ hơn `RDESK_PRESENCE_TIMEOUT`. |
| `RDESK_PRESENCE_TIMEOUT` | | `60s` | Agent im lặng quá khoảng này thì bị coi là mất kết nối (OFFLINE) và bị đóng. Cũng là cửa sổ UNKNOWN sau khi server khởi động. |
| `RDESK_VIEWER_GRACE` | | `30s` | Sau khi viewer mất kết nối, phiên được giữ chừng này để viewer nối lại bằng `SessionJoin`; hết hạn thì kết thúc `VIEWER_LOST`. |
| `RDESK_AGENT_GRACE` | | `30s` | Tương tự cho agent; hết hạn thì kết thúc `AGENT_LOST`. |
| `RDESK_SESSION_MAX` | | `12h` | Thời lượng tối đa của một phiên; hết hạn kết thúc `MAX_DURATION`. |
| `RDESK_TURN_SECRET` | | | `static-auth-secret` của coturn (secret). Phải đặt cùng `RDESK_TURN_URLS`. |
| `RDESK_TURN_URLS` | | | Danh sách URL `turn:`/`turns:` cách nhau bằng dấu phẩy. |
| `RDESK_STUN_URLS` | | | Danh sách URL `stun:`/`stuns:` cách nhau bằng dấu phẩy. |
| `RDESK_TURN_TTL` | | `10m` | Hạn của credential TURN (`<hết hạn>:<session_id>`, HMAC-SHA1). |

### Tin công nghệ ở trang chủ

| Biến | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `RDESK_NEWS_HACKERNEWS_URL` | | `https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=40` | Nguồn Hacker News (Algolia). Đặt `off` để tắt (để rỗng thì vẫn dùng mặc định). |
| `RDESK_NEWS_DEVTO_URL` | | `https://dev.to/api/articles?top=1&per_page=40` | Nguồn DEV. Đặt `off` để tắt (để rỗng thì vẫn dùng mặc định). |
| `RDESK_NEWS_REFRESH` | | `15m` | Chu kỳ lấy lại tin. |

Server cần ra được Internet qua HTTPS để lấy tin; nếu không, trang chủ hiện "Couldn't load headlines".

Các hạn cố định trong code: agent phải xong `Hello` và `AuthResponse` trong 10 giây; agent phải `SessionAccept` trong
15 giây kể từ lúc tạo phiên, và phiên phải `active` trong 30 giây kể từ lúc đó (`ICE_FAILED`); viewer phải `SessionJoin`
trong 30 giây (hạn của grant).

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
server admin bootstrap --username U --org-name N [--totp-secret S]
server admin user reset-password --username U
server admin user reset-totp --username U [--totp-secret S]
server admin user sessions revoke-all --username U
server admin token create [--label L] [--ttl 1h|7d|never] [--max-uses N] [--require-approval] [--org ID|USERNAME]
server admin token list|revoke <id> [--org ID|USERNAME]
server admin device list [--org ID|USERNAME]
server admin device approve|revoke <id> [--org ID|USERNAME]
server admin device rename <id> <name> [--org ID|USERNAME]
server version
```

Các lệnh `admin` đọc mật khẩu từ stdin: trên terminal thì không hiện ký tự và hỏi lại lần hai,
còn khi chạy trong script thì đọc từng dòng. Trong `task up`, có thể chạy:
`docker compose --env-file .env -f deploy/docker-compose.dev.yml run --rm migrate admin bootstrap --username … --org-name …`
(thêm `-T` khi đưa dữ liệu vào stdin qua pipe). Chi tiết bảo mật xem [docs/security/auth.md](../security/auth.md).

`admin token create` in token ra **stdout** (một dòng, chỉ hiện một lần) và thông tin phụ ra stderr, nên dùng được
`TOKEN=$(server admin token create)`. Mặc định hạn 1 giờ và dùng một lần. Hạn token cũng là hạn truy cập của Mac đăng ký
bằng nó ([ADR-0016](../adr/0016-token-bounds-device-access.md)), nên muốn Mac kết nối lâu dài thì truyền `--ttl never`.
`--org` nhận ID organization hoặc username của chủ organization. Không truyền `--org` thì lệnh chỉ chạy được khi có đúng
một organization người dùng (organization của quản trị viên không tính).

### Tài khoản quản trị mặc định

Lần đầu `serve` chạy mà chưa có quản trị viên, server tạo tài khoản `admin` với mật khẩu `123456`
([ADR-0015](../adr/0015-accounts-platform-admin.md)). Hãy đăng nhập ngay tại `/login`: hệ thống buộc cài TOTP và đổi
mật khẩu. Sau đó, tạo tài khoản người dùng ở `/admin`. Nếu mất quyền vào tài khoản admin, dùng
`server admin user reset-password --username admin` và `server admin user reset-totp --username admin`.
`admin device revoke` ghi vào database và gửi `NOTIFY rdesk_device_revoked`; server đang chạy (process khác) nhận được
và ngắt agent, kết thúc phiên trong vòng vài giây (P08).

`--role=api` chỉ phục vụ REST, `--role=gateway` chỉ phục vụ WebSocket. Mọi role đều có `/healthz` và
`/readyz`. Phase 1 dùng `all`.
