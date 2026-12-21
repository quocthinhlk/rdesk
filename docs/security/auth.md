# Đăng nhập và phiên web

Mô tả cách module `identity` (P06) áp dụng ADR-0006 và các bất biến ở CLAUDE.md §7.

## Luồng

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant S as Server
    B->>S: POST /v1/auth/login {username, password}
    Note over S: rate limit theo IP và theo username<br/>Argon2id (hash giả nếu username không tồn tại)
    S-->>B: 200 {mfa_required, totp_setup_required}, cookie A (mfa_passed=false, sống 5 phút; 15 phút nếu phải cài TOTP)
    B->>S: POST /v1/auth/totp {code} + cookie A
    Note over S: TOTP ±1 bước, mỗi bước chỉ dùng một lần<br/>hoặc mã recovery (xóa ngay sau khi dùng)
    S-->>B: 200 Me, cookie B (token mới, mfa_passed=true); A bị thu hồi
    B->>S: GET /v1/me + cookie B
    B->>S: POST /v1/auth/logout + cookie B
    S-->>B: 204, xóa cookie
```

## Quy tắc

| Chủ đề | Quy tắc |
|---|---|
| Mật khẩu | Argon2id m=64 MiB, t=3, p=2, salt 16 byte, lưu dạng PHC `$argon2id$v=19$m=…,t=…,p=…$salt$hash`. Tối thiểu 8 ký tự, tối đa 1024 byte. Hash được tính lại khi tham số đổi. Tối đa 4 phép hash chạy cùng lúc (giới hạn RAM). |
| Username không tồn tại | Vẫn verify với một hash giả cùng tham số. Lỗi trả về giống hệt sai mật khẩu: `401 invalid_credentials`. |
| TOTP | SHA-1, 6 số, bước 30 giây, cho lệch ±1 bước. Secret 20 byte, mã hóa AES-256-GCM bằng `RDESK_DATA_KEY`, AAD là user ID. Khi chấp nhận một mã, `totp_last_step` tăng lên bằng một lệnh UPDATE có điều kiện, nên mã đã dùng hoặc mã cũ hơn đều bị từ chối, kể cả khi hai request đến cùng lúc. |
| Mã recovery | 10 mã, mỗi mã 80 bit (16 ký tự base32, dạng `xxxx-xxxx-xxxx-xxxx`). Chỉ lưu SHA-256. Bước TOTP chấp nhận mã này, và mã bị xóa khỏi mảng một cách nguyên tử. |
| Phiên | Token `rds_` + 32 byte ngẫu nhiên, chỉ lưu SHA-256. Cookie `__Host-rdesk_session; Path=/; HttpOnly; Secure; SameSite=Strict`, không có Max-Age, nên đóng trình duyệt là mất phiên. Phiên trước MFA sống 5 phút. Phiên đầy đủ hết hạn khi không hoạt động quá `RDESK_SESSION_IDLE_TTL` hoặc khi đạt `RDESK_SESSION_ABSOLUTE_TTL`. `last_seen_at` được cập nhật tối đa một lần mỗi phút. |
| Chống session fixation | Qua bước TOTP thì cấp token mới và thu hồi token cũ trong cùng một transaction. |
| CSRF / Origin | Request không phải GET thiếu `X-RDesk-Request: 1`, có `Origin` khác `RDESK_PUBLIC_URL`, hoặc có `Sec-Fetch-Site: cross-site` sẽ bị trả `403 origin_rejected`. Request không có `Origin` (agent, curl) vẫn được chấp nhận nếu có header trên. |
| Rate limit | `RDESK_LOGIN_RATE` (mặc định 10/phút), tính theo IP và theo tài khoản, dùng chung cho cả hai bước. Vượt giới hạn trả `429 rate_limited` kèm `Retry-After`. |
| Khóa tài khoản | Sai 10 lần liên tiếp (mật khẩu hoặc mã TOTP) thì khóa 15 phút. Trong lúc bị khóa, kể cả mật khẩu đúng cũng nhận lỗi `invalid_credentials` chung chung. Đăng nhập thành công thì bộ đếm về 0. |
| Audit | `auth.login.success`, `auth.login.failure`, `auth.totp.failure`, `auth.logout`, `auth.locked`, `user.created`, `user.totp_reset`, cùng `user.password_reset` và `user.sessions_revoked`. Metadata chỉ chứa lý do và phương thức, không bao giờ chứa mật khẩu, mã hay token. |
| Log | Access log chỉ ghi path, không ghi query, header hay body. Có test bắt log của toàn bộ luồng và kiểm tra không có mật khẩu, mã, token hay secret. |

## Tài khoản, lần đăng nhập đầu và quên mật khẩu (ADR-0015)

| Chủ đề | Quy tắc |
|---|---|
| Cài TOTP lần đầu | Tài khoản chưa có TOTP nhận `totp_setup_required` khi đăng nhập. Phiên trước MFA chỉ gọi được `POST /v1/auth/totp/setup` (trả secret, URI và QR PNG; secret chờ được lưu mã hóa với AAD = user ID ‖ `totp-pending`), `POST /v1/auth/totp/setup/confirm {code}` và đăng xuất. Xác nhận đúng thì bật TOTP, cấp phiên đầy đủ (thu hồi phiên A) và trả 10 mã khôi phục, chỉ hiện một lần. |
| Bắt đổi mật khẩu | Tài khoản do admin tạo, hoặc vừa được admin đặt lại mật khẩu, có `must_change_password`. Khi cờ này bật, mọi API trừ `GET /v1/me`, `POST /v1/me/password` và đăng xuất đều trả `403 password_change_required`, và viewer WebSocket bị đóng `4403`. |
| Đổi mật khẩu | `POST /v1/me/password {current_password, new_password}`. Phải đúng mật khẩu hiện tại (sai thì trả `400 wrong_password`), và mật khẩu mới phải khác mật khẩu cũ. Đổi xong thì mọi phiên khác bị thu hồi. |
| Quên mật khẩu | `POST /v1/auth/recover {username, recovery_code, new_password}`, không cần đăng nhập. Có rate limit theo IP và theo username. Mã sai, username lạ, tài khoản bị khóa hay vô hiệu đều trả cùng một lỗi `401 invalid_recovery`, và mã sai được cộng vào bộ đếm khóa. Thành công thì mã đó bị xóa, mọi phiên bị thu hồi và audit ghi `user.password_recovered`. |
| Quyền | `Principal.MayUseDevices()` = đã qua MFA, không phải admin, không phải đổi mật khẩu. Admin chỉ gọi được `/v1/admin/*`; người dùng thường gọi `/v1/admin/*` thì nhận `403 forbidden`. Admin không tác động được lên một admin khác. |
| Audit thêm | `user.password_changed`, `user.password_recovered`, `auth.recover.failure`, `user.totp_enabled`, `user.disabled`, `user.enabled`, `user.deleted`. Thao tác của admin được ghi vào cả organization của admin lẫn organization của người dùng. |

## Khôi phục (CLI trên server)

```
server admin bootstrap --username U --org-name N   # mật khẩu đọc từ stdin, in QR + URI + 10 mã recovery, bắt nhập mã TOTP để xác nhận
server admin user reset-password --username U      # mở khóa và thu hồi mọi phiên
server admin user reset-totp --username U          # secret và mã recovery mới, thu hồi mọi phiên
server admin user sessions revoke-all --username U
```

`--totp-secret` (secret cố định cho e2e) chỉ được chấp nhận khi `RDESK_ENV=dev`.

## Thiết bị (agent)

Agent không có mật khẩu hay token dài hạn: server chỉ lưu public key P-256 (ADR-0004), nên lộ database không giả được agent.

| Chủ đề | Cách làm |
|---|---|
| Token enrollment | Người dùng tạo ở `/tokens` (`POST /v1/tokens {label, duration}`, 1 token = 1 Mac) hoặc bằng CLI. Hạn của token cũng là hạn truy cập của Mac (ADR-0016). `rdt_` + base62(32 byte); chỉ lưu SHA-256. Hạn, số lượt dùng và thu hồi được kiểm tra trong transaction có `SELECT ... FOR UPDATE`, nên enroll song song không vượt `max_uses`. |
| Phản hồi lỗi | Token lạ, thu hồi, hết hạn, hết lượt: cùng `404 token_invalid`, cùng nội dung. Lý do chỉ có trong audit. |
| Brute force | Rate limit theo IP cho cả `preview` và `enroll`. Token có 256 bit entropy nên đoán là bất khả thi; rate limit chủ yếu chống làm đầy audit log. |
| Challenge | Nonce 32 byte, 30 giây, dùng một lần (tiêu cả khi sai), tối đa 10 000 nonce đang chờ. Không kiểm tra thiết bị có tồn tại lúc phát nonce. |
| Chữ ký | ECDSA P-256 + SHA-256 trên `rdesk-agent-auth-v1` ‖ nonce ‖ device_id, dạng DER. Kiểm tra chữ ký trước trạng thái thiết bị. |
| Khóa | Chỉ nhận SPKI DER P-256 ở dạng chuẩn; không enroll cùng một khóa hai lần. |
| Audit | `token.created`, `token.used`, `token.rejected`, `token.revoked`, `device.enrolled`, `device.approved`, `device.renamed`, `device.revoked`. Không có token (chỉ 6 ký tự đầu), nonce hay chữ ký. |

## Rủi ro đã chấp nhận

- **Mật khẩu mặc định `admin`/`123456`** yếu cho đến lần đăng nhập đầu (ADR-0015). Hãy đăng nhập ngay sau khi triển khai.
- **Khóa tài khoản có thể bị dùng để DoS.** Ai biết username có thể khóa chủ tài khoản 15 phút bằng
  cách thử sai 10 lần. Rate limit làm chậm việc này nhưng không chặn được. Cách mở khóa:
  `admin user reset-password`.
- **SHA-1 trong TOTP** là mặc định mà mọi ứng dụng authenticator đều hỗ trợ. HMAC-SHA1 vẫn an toàn
  cho mục đích này.
- **Nonce của agent nằm trong bộ nhớ** của process, như rate limit. Khi chạy nhiều gateway, nonce phải chuyển sang kho dùng chung.
- **Thu hồi thiết bị từ CLI** đến server đang chạy qua Postgres `LISTEN/NOTIFY` (`rdesk_device_revoked`). Nếu kết nối LISTEN
  đang đứt lúc thu hồi thì thông báo bị mất; thiết bị vẫn bị chặn ở lần xác thực kế tiếp.
- **Trạng thái phiên đang sống và presence nằm trong bộ nhớ** của process gateway (Phase 1 chạy một process).
  Khóa phiên thì nằm ở database (unique index một phần), nên không bao giờ có hai phiên sống trên một thiết bị.
- **Viewer được kiểm tra lại web session mỗi 30 giây** khi socket đang mở; đăng xuất hoặc hết hạn thì socket bị đóng `4401`.
- **Rate limit nằm trong bộ nhớ**, nên mất khi restart và không chia sẻ giữa nhiều process. Phase 1
  chỉ chạy một process.
