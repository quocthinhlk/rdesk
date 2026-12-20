# @rdesk/api-client

Client REST sinh từ `api/openapi.yaml` (openapi-typescript + openapi-fetch).

- `credentials: same-origin`; tự thêm `X-RDesk-Request: 1` cho request không phải GET (không cần truyền tham số này).
- Mọi phản hồi không 2xx được ném thành `ApiError{status, code, detail, problem, retryAfter}`; lỗi mạng có `status 0`, `code network_error`.
- `client.onUnauthenticated(fn)`: gọi khi server trả 401 `unauthenticated` (phiên web mất hoặc hết hạn).
