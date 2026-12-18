# Agent giả (fakeagent)

`server/cmd/fakeagent` (mã ở `server/internal/fakeagent`) là một agent giả nói đủ giao thức của
[PROTOCOL.md](../PROTOCOL.md), kể cả WebRTC (pion/webrtc v4). Web client và CI dùng nó thay cho MacBook thật.
Đây là công cụ test: nó **ghi lại input** (agent thật không bao giờ làm vậy) và **không được đưa vào image production**
(Dockerfile của server chỉ build `cmd/server`).

## Chạy

```
fakeagent --server http://localhost:8080 --token rdt_… --state-dir ./state --sandbox ./sandbox \
          --debug-addr 127.0.0.1:9191 [--simulate-sleep] [--debug]
```

| Cờ | Ý nghĩa |
|---|---|
| `--server` | URL gốc của server |
| `--token` | Token enrollment, chỉ cần ở lần chạy đầu (hoặc biến `RDESK_ENROLL_TOKEN`) |
| `--state-dir` | Chứa `key.der` (khóa P-256), `device.json` (device_id) và `input.jsonl` |
| `--sandbox` | Thư mục duy nhất mà kênh `file` được đọc/ghi |
| `--debug-addr` | HTTP debug, **chỉ nhận địa chỉ loopback**; để trống để tắt |
| `--simulate-sleep` | Sau khi kết nối 1 giây: gửi `WILL_SLEEP`, ngắt `--sleep-for` (mặc định 5 giây), rồi nối lại với `DID_WAKE` |

Lần đầu: preview + enroll với khóa tự sinh. Các lần sau: xác thực bằng khóa đã lưu. Mất kết nối thì tự nối lại
(backoff 0,5 → 10 giây). Khi server thu hồi thiết bị, fakeagent dừng và thoát với lỗi `device revoked`.

## Phiên

`SessionRequest` → `SessionAccept` → PeerConnection (ICE servers của server) → track H.264 phát lặp
`server/testdata/pattern.h264` (1280x800, 30 fps, Baseline, GOP 60; sinh bằng `server/scripts/gen-pattern.sh`; bản sao để
`go:embed` nằm ở `internal/fakeagent/pattern.h264`, một test bắt lỗi lệch) → sáu DataChannel đúng cấu hình ở CLAUDE.md §6 → offer, trickle ICE →
`SessionConnected` kèm `connection_type` lấy từ cặp candidate đã chọn.

| Kênh | Hành vi |
|---|---|
| `input`, `input-motion` | Ghi mọi `InputEvent` vào bộ nhớ và `input.jsonl` |
| `cursor` | Gửi `CursorState` chạy vòng tròn, 30 lần/giây |
| `clipboard` | Lưu `ClipboardUpdate` nhận được và trả `ClipboardAck` |
| `control` | `Ping`→`Pong`; ghi `SetQuality`, `ResizeHint`, `SpecialAction`; `ActionRequest`→`ActionResult{ok}`; gửi `StatsReport` mỗi 2 giây |
| `file` | `ListDir`, upload có resume (`.<transfer_id>.part`), download có offset, SHA-256 |

### Kênh file và sandbox

Đường dẫn là tương đối so với sandbox (`""` và `.` là gốc) hoặc tuyệt đối nằm trong sandbox. Mọi thứ khác bị
`permission_denied`: `..`, đường dẫn tuyệt đối ngoài sandbox, symlink (kể cả junction của Windows) trên đường đi.
`name` của upload phải là tên file trơn; `transfer_id` chỉ gồm `[A-Za-z0-9_-]`, tối đa 64. File `.part` bị ẩn khỏi `ListDir`
và giữ lại khi mất kết nối để resume. Một `ListDir` trả tối đa 500 mục. Việc kiểm tra và mở file không atomic
(TOCTOU): sandbox là thư mục test, không phải ranh giới bảo mật cho dữ liệu thật.

## HTTP debug (127.0.0.1)

| Endpoint | Tác dụng |
|---|---|
| `GET /debug/events?since=<seq>&kind=<ws,session,input,clipboard,control>` | Các sự kiện agent đã thấy |
| `POST /debug/clipboard` `{"text":"…"}` hoặc `{"items":[{"mime","data_b64"}]}` | Đẩy `ClipboardUpdate` từ phía agent (tối đa 60 KiB) |
| `POST /debug/status` `{"screen_locked":true,"display_asleep":false,"secure_input":false,"permissions_missing":["accessibility"]}` | Đẩy `AgentStatus` |
| `POST /debug/drop[?seconds=10]` | Ngắt WebSocket và chưa nối lại trong khoảng đó |
| `GET /debug/state` | device_id, connected, session_id, clipboard, quality, resize, status |

## Test

- `server/internal/fakeagent`: unit test của kênh file (traversal, tuyệt đối, symlink, resume, checksum) và của file pattern.
- `server/test/integration/fakeagent_test.go`: viewer giả lập bằng pion (đăng nhập, presence, tạo phiên, `SessionJoin`, answer,
  ≥ 30 frame RTP, `PointerButton(0.5, 0.5)`, clipboard hai chiều, control, upload 20 MB ngắt giữa chừng rồi resume, so SHA-256,
  download có offset, chặn đường dẫn ra ngoài, `DELETE` phiên rồi presence vẫn ONLINE), cùng test revoke, simulate-sleep,
  drop/reconnect và giữ danh tính giữa hai lần chạy.
- Chạy: `task e2e` hoặc `cd server && go test -tags integration -count=10 ./test/integration/...`.

## e2e thủ công: `task e2e:up` / `task e2e:down`

Cần `.env` (xem `.env.example`, thêm `RDESK_TURN_SECRET`). `e2e:up` dựng project compose riêng `rdesk-e2e`
(Postgres, migrate, server, coturn), tạo owner `e2e@rdesk.local` với TOTP cố định (chỉ khi `RDESK_ENV=dev`), tạo token
enrollment, build và chạy fakeagent trên máy host rồi chờ ONLINE (tối đa 5 giây). Thông tin đăng nhập được in ra.
`e2e:down` dừng fakeagent và xóa database e2e. Dùng chung cổng 8080/9090 với `task up`, nên không chạy cùng lúc.
coturn dev không có TLS và chỉ publish cổng relay trên loopback, nên kết nối qua TURN chỉ thử được từ chính máy này.
