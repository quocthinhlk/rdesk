# gateway

WebSocket của agent (`/v1/agent/ws`) và viewer (`/v1/viewer/ws`), presence, chuyển tiếp signaling.

| File | Nội dung |
|---|---|
| `gateway.go` | `Gateway`, `Run` (LISTEN, bus, sweeper), `sweep`, notifier của phiên |
| `agent.go` | Luồng xác thực agent (Hello → AuthChallenge → AuthResponse), xử lý frame, thay thế kết nối (4409) |
| `viewer.go` | Cookie + Origin, `SubscribeDevices`, `SessionJoin`, relay signal, Ping/Pong |
| `conn.go` | Mỗi kết nối một reader và một writer goroutine, hàng đợi gửi có giới hạn (đầy thì đóng), rate limit |
| `presence.go` | `Tracker`: ONLINE / SLEEP / OFFLINE / UNKNOWN, publish `presence.<org_id>` |

Hạn thời gian là dữ liệu do sweeper kiểm tra với `clock.Clock`, nên test chỉ cần tăng `FakeClock`. Gateway không xử lý
media, không log SDP ở mức info (chỉ debug, chỉ ghi loại và kích thước).
