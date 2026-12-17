# ADR-0002: PostgreSQL, `org_id` ở mọi bảng nghiệp vụ

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Phase 1 chỉ có một tổ chức, nhưng bản SaaS sau này cần cô lập dữ liệu giữa các tenant. Thêm tenant vào một schema đã chạy thật thì tốn kém và dễ sót.

## Quyết định

- Dùng PostgreSQL bản stable hiện hành, truy cập bằng `pgx`, truy vấn viết tay rồi sinh code bằng `sqlc`, migration bằng `goose`.
- Mọi bảng nghiệp vụ có cột `org_id`, và mọi truy vấn phải lọc theo `org_id`.
- ID là UUIDv7, sinh ở tầng ứng dụng.
- Token chỉ lưu dạng SHA-256. TOTP secret được mã hóa AES-256-GCM bằng `RDESK_DATA_KEY`.
- Chưa dùng Redis.

## Hệ quả

- Lên multi-tenant không cần migration lớn.
- Mỗi truy vấn và mỗi test đều phải mang `org_id`, kể cả khi Phase 1 chỉ có một giá trị. Test tích hợp cần có trường hợp hai tổ chức để chứng minh dữ liệu không lẫn.
- UUIDv7 có thứ tự theo thời gian nên index B-tree ít bị phân mảnh.
- Mất `RDESK_DATA_KEY` là mất mọi TOTP secret, nên khóa này phải có bản sao lưu ngoài server.
