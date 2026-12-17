# tenancy

Tổ chức và membership. `service` tạo org, thêm thành viên, liệt kê org của một user và kiểm tra
membership. Membership không tồn tại trả `not_found`, nên không phân biệt được với org của người khác.

Chia lớp: `service/` (nghiệp vụ), `store/` (sqlc). Chưa có REST ở Phase 1. Module khác chỉ gọi vào `service`.
