# docs/testing

Chiến lược kiểm thử và hướng dẫn chạy test tích hợp, e2e.

## Server

| Lệnh | Nội dung |
|---|---|
| `task server:test` | Unit test, không cần Docker |
| `task server:test:integration` | Test gắn tag `integration`, chạy với PostgreSQL thật qua testcontainers |

`internal/testkit` dựng một server đầy đủ trên database riêng của mỗi test, với đồng hồ giả và log
được ghi lại:

- `testkit.New(t)`, `CreateOrgUser`, `SignIn`, `Do(Request{…})`, `TOTP`, `NextStep`.
- `testkit.AssertCrossTenantDenied(t, owner, stranger, access)`: mọi thao tác theo org phải gọi
  helper này. Thao tác phải thành công với org sở hữu, và trả `not_found` hoặc `forbidden` với org khác.
- `FastPasswordParams` làm Argon2 nhẹ đi để test chạy nhanh. Production luôn dùng m=64 MiB, t=3, p=2.

## Web

Xem [web.md](web.md): Vitest cho các gói, Playwright trên stack `task e2e:up`.
