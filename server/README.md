# server

Modular monolith viết bằng Go: REST API, WebSocket gateway và CLI quản trị trong một binary
(`cmd/server`). Cấu hình xem tại [docs/ops/config.md](../docs/ops/config.md).

| Thư mục | Nội dung |
|---|---|
| `cmd/server` | Các lệnh cobra: `serve`, `migrate`, `admin`, `version` |
| `internal/app` | Ghép module vào HTTP server; endpoint chưa cài trả 501 |
| `internal/<module>` | `handler/`, `service/`, `store/` (sqlc) |
| `internal/platform` | Hạ tầng dùng chung |
| `db/migrations`, `db/queries` | Schema (goose) và truy vấn (sqlc) |
| `gen/` | Code sinh từ OpenAPI và proto |
| `tools/` | Module riêng chứa sqlc, vì sqlc kéo theo cgo; không đi vào binary |
| `test/integration` | Test có build tag `integration` |

Dockerfile build image distroless chạy bằng user nonroot: `docker build -t rdesk-server server/`.
