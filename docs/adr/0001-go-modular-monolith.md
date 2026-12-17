# ADR-0001: Server Go dạng modular monolith

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Phase 1 chỉ có một người dùng và chạy trên một VPS 4 GB, nhưng phải mở rộng được thành SaaS mà không viết lại. Server cần phục vụ REST, WebSocket của agent và viewer, cùng các lệnh quản trị.

## Quyết định

- Một binary Go duy nhất, chạy theo vai trò `--role=all|api|gateway`. Phase 1 dùng `all`.
- Chia module theo nghiệp vụ: `identity`, `tenancy`, `devices`, `remote`, `gateway`, `audit`. Mỗi module có `handler/`, `service/`, `store/`.
- Mọi nghiệp vụ nằm trong service layer. REST handler, WebSocket handler và CLI đều chỉ gọi service.
- Hạ tầng dùng chung nằm trong `internal/platform`.
- Thư viện cố định theo CLAUDE.md §3: `chi`, `coder/websocket`, `pgx` + `sqlc` + `goose`, `cobra`, `slog`.

## Hệ quả

- Triển khai và debug đơn giản: một tiến trình, một log, một lần build.
- Khi cần mở rộng, chạy riêng `api` và `gateway` mà không đổi code nghiệp vụ. Lúc đó presence và bus phải chuyển từ bộ nhớ sang dịch vụ dùng chung.
- Ranh giới module chỉ được giữ bằng quy ước và review. Cần kiểm tra để module không truy cập thẳng `store` của module khác.
