# audit

Ghi và truy vấn `audit_logs`. Tên action là hằng số trong `service`. Metadata không bao giờ chứa
mật khẩu, mã, token hay nội dung người dùng.

Chia lớp: `service/` (nghiệp vụ), `store/` (sqlc). Module khác chỉ gọi vào `service`.
