# identity

Người dùng, mật khẩu (Argon2id), TOTP, mã recovery, phiên web. Quy tắc xem
[docs/security/auth.md](../../../docs/security/auth.md).

- `service/`: mọi quy tắc (login, bước TOTP, xác thực phiên, logout, me, các thao tác admin).
- `handler/`: các operation REST `login`, `verifyTotp`, `logout`, `getMe`, cùng middleware
  `RequireSession`, gắn `authz.Principal` (user + org) vào context.
- `store/`: truy vấn sqlc.
