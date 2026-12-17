# Đăng nhập và phiên web

Mô tả cách module `identity` (P06) áp dụng ADR-0006 và các bất biến ở CLAUDE.md §7.

## Luồng

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant S as Server
    B->>S: POST /v1/auth/login {email, password}
    Note over S: rate limit theo IP và theo email<br/>Argon2id (hash giả nếu email không tồn tại)
    S-->>B: 200 {mfa_required}, cookie A (mfa_passed=false, sống 5 phút)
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
| Email không tồn tại | Vẫn verify với một hash giả cùng tham số. Lỗi trả về giống hệt sai mật khẩu: `401 invalid_credentials`. |
| TOTP | SHA-1, 6 số, bước 30 giây, cho lệch ±1 bước. Secret 20 byte, mã hóa AES-256-GCM bằng `RDESK_DATA_KEY`, AAD là user ID. Khi chấp nhận một mã, `totp_last_step` tăng lên bằng một lệnh UPDATE có điều kiện, nên mã đã dùng hoặc mã cũ hơn đều bị từ chối, kể cả khi hai request đến cùng lúc. |
| Mã recovery | 10 mã, mỗi mã 80 bit (16 ký tự base32, dạng `xxxx-xxxx-xxxx-xxxx`). Chỉ lưu SHA-256. Bước TOTP chấp nhận mã này, và mã bị xóa khỏi mảng một cách nguyên tử. |
| Phiên | Token `rds_` + 32 byte ngẫu nhiên, chỉ lưu SHA-256. Cookie `__Host-rdesk_session; Path=/; HttpOnly; Secure; SameSite=Strict`, không có Max-Age, nên đóng trình duyệt là mất phiên. Phiên trước MFA sống 5 phút. Phiên đầy đủ hết hạn khi không hoạt động quá `RDESK_SESSION_IDLE_TTL` hoặc khi đạt `RDESK_SESSION_ABSOLUTE_TTL`. `last_seen_at` được cập nhật tối đa một lần mỗi phút. |
| Chống session fixation | Qua bước TOTP thì cấp token mới và thu hồi token cũ trong cùng một transaction. |
| CSRF / Origin | Request không phải GET thiếu `X-RDesk-Request: 1`, có `Origin` khác `RDESK_PUBLIC_URL`, hoặc có `Sec-Fetch-Site: cross-site` sẽ bị trả `403 origin_rejected`. Request không có `Origin` (agent, curl) vẫn được chấp nhận nếu có header trên. |
| Rate limit | `RDESK_LOGIN_RATE` (mặc định 10/phút), tính theo IP và theo tài khoản, dùng chung cho cả hai bước. Vượt giới hạn trả `429 rate_limited` kèm `Retry-After`. |
| Khóa tài khoản | Sai 10 lần liên tiếp (mật khẩu hoặc mã TOTP) thì khóa 15 phút. Trong lúc bị khóa, kể cả mật khẩu đúng cũng nhận lỗi `invalid_credentials` chung chung. Đăng nhập thành công thì bộ đếm về 0. |
| Audit | `auth.login.success`, `auth.login.failure`, `auth.totp.failure`, `auth.logout`, `auth.locked`, `user.created`, `user.totp_reset`, cùng `user.password_reset` và `user.sessions_revoked`. Metadata chỉ chứa lý do và phương thức, không bao giờ chứa mật khẩu, mã hay token. |
| Log | Access log chỉ ghi path, không ghi query, header hay body. Có test bắt log của toàn bộ luồng và kiểm tra không có mật khẩu, mã, token hay secret. |

## Khôi phục (CLI trên server)

```
server admin bootstrap --email E --org-name N      # mật khẩu đọc từ stdin, in QR + URI + 10 mã recovery, bắt nhập mã TOTP để xác nhận
server admin user reset-password --email E         # mở khóa và thu hồi mọi phiên
server admin user reset-totp --email E             # secret và mã recovery mới, thu hồi mọi phiên
server admin user sessions revoke-all --email E
```

`--totp-secret` (secret cố định cho e2e) chỉ được chấp nhận khi `RDESK_ENV=dev`.

## Rủi ro đã chấp nhận

- **Khóa tài khoản có thể bị dùng để DoS.** Ai biết email có thể khóa chủ tài khoản 15 phút bằng
  cách thử sai 10 lần. Rate limit làm chậm việc này nhưng không chặn được. Cách mở khóa:
  `admin user reset-password`.
- **SHA-1 trong TOTP** là mặc định mà mọi ứng dụng authenticator đều hỗ trợ. HMAC-SHA1 vẫn an toàn
  cho mục đích này.
- **Rate limit nằm trong bộ nhớ**, nên mất khi restart và không chia sẻ giữa nhiều process. Phase 1
  chỉ chạy một process.
