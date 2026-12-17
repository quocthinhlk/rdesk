# ADR-0010: Quản trị bằng CLI, chưa có admin UI

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Phase 1 có một tổ chức và một người dùng. Admin UI là một bề mặt tấn công và một khối việc lớn mà chưa có ai cần.

## Quyết định

- Việc quản trị (tạo tổ chức và người dùng, đặt lại mật khẩu hoặc TOTP, tạo token enrollment, thu hồi thiết bị) làm qua `server admin ...` bằng `cobra`.
- CLI gọi cùng service layer với REST, nên giữ nguyên quy tắc nghiệp vụ và ghi audit.
- Chỉ chạy được khi có quyền vào server, ví dụ `docker compose exec`.

## Hệ quả

- Không có trang quản trị để tấn công qua mạng.
- Khôi phục tài khoản cần SSH vào VPS; chấp nhận được với một người dùng.
- Admin UI sau này chỉ cần thêm handler, vì nghiệp vụ đã có trong service.
