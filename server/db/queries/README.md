# Truy vấn sqlc

Mỗi module có một file `<module>.sql`; `sqlc.yaml` sinh code vào `internal/<module>/store`.
Truy vấn dữ liệu của tổ chức luôn nhận `org_id` làm tham số. Sinh lại bằng `task server:sqlc` (nằm trong `task gen`).
