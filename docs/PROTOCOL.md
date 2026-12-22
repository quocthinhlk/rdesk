# Giao thức RDesk

Tài liệu này mô tả cách server, agent và trình duyệt nói chuyện với nhau. Định nghĩa chính xác nằm trong contract; khi tài liệu và contract khác nhau thì contract đúng.

- REST: [api/openapi.yaml](../api/openapi.yaml)
- WebSocket và DataChannel: [proto/rdesk/v1](../proto/rdesk/v1/)

Lý do thiết kế: [ADR-0004](adr/0004-device-key-challenge.md), [ADR-0005](adr/0005-webrtc-p2p-turn.md), [ADR-0007](adr/0007-openapi-protobuf.md), [ADR-0009](adr/0009-single-session-takeover.md).

## 1. Quy tắc chung

### 1.1 Tương thích

- Mọi enum có giá trị `0 = *_UNSPECIFIED`. Bên nhận coi giá trị lạ như `UNSPECIFIED`.
- Không bao giờ dùng lại số field. Field bị bỏ phải được `reserved`.
- Chỉ được thêm field, không đổi nghĩa field đã có. Bên nhận bỏ qua field lạ.
- `buf breaking` (mức FILE) chạy trong CI cho mọi thay đổi ở `proto/`.
- Thay đổi không tương thích phải tăng `version` của envelope, và server phục vụ song song hai version trong thời gian chuyển đổi.

### 1.2 Envelope của WebSocket

Mỗi WebSocket message là **một binary frame** chứa đúng một message Protobuf:

| Kết nối | Client gửi | Server gửi |
|---|---|---|
| `WSS /v1/agent/ws` | `AgentFrame` | `ServerFrame` |
| `WSS /v1/viewer/ws` | `ViewerFrame` | `ViewerServerFrame` |

Mỗi frame có bốn trường chung:

| Trường | Ý nghĩa |
|---|---|
| `version` | Phiên bản giao thức, hiện là `1`. Server từ chối version không hỗ trợ bằng `Error{code: version_unsupported}` rồi đóng `4400`. |
| `msg_id` | Bộ đếm của bên gửi trong một kết nối, bắt đầu từ 1. |
| `correlation_id` | `msg_id` của frame mà frame này trả lời; `0` nếu không trả lời frame nào. |
| `ts_unix_ms` | Đồng hồ của bên gửi. Chỉ dùng để chẩn đoán, không dùng để xác thực. |

ID (`device_id`, `session_id`, `transfer_id`, `request_id`) là UUID dạng chuỗi. Server sinh UUIDv7, riêng `transfer_id` và `request_id` do bên khởi tạo sinh.

### 1.3 Mã đóng WebSocket

| Mã | Khi nào | Bên bị đóng nên làm gì |
|---|---|---|
| `1000` | Đóng bình thường | Không kết nối lại, trừ khi người dùng yêu cầu |
| `1001` | Server tắt hoặc khởi động lại | Kết nối lại theo backoff |
| `1009` | Frame lớn hơn 64 KiB | Sửa lỗi phía client; không kết nối lại ngay |
| `4400` | Frame sai định dạng, sai version, hoặc sai thứ tự (ví dụ gửi `Heartbeat` trước khi xác thực) | Như trên |
| `4401` | Chưa xác thực: thiếu cookie, chữ ký sai, hết thời gian xác thực | Viewer quay lại trang đăng nhập; agent kết nối lại theo backoff |
| `4403` | Bị cấm: thiết bị bị thu hồi hoặc hết hạn (có frame `Revoked` trước), thiết bị chưa được duyệt (không có `Revoked`), Origin không hợp lệ | Sau `Revoked`: agent dừng hẳn, xoá khoá và yêu cầu enroll lại. Không có `Revoked`: agent thử lại sau 60 giây. Viewer báo lỗi |
| `4409` | Bị kết nối mới thay thế: agent cùng `device_id` kết nối lại, hoặc phiên bị takeover | **Không** kết nối lại tự động |
| `4429` | Vượt giới hạn tần suất | Kết nối lại sau ít nhất 30 giây |

### 1.4 Giới hạn kích thước

| Đối tượng | Giới hạn | Khi vượt |
|---|---|---|
| Một frame WebSocket | 64 KiB | Server đóng `1009` |
| Một message DataChannel | 64 KiB | Bên nhận bỏ message và ghi cảnh báo (không ghi nội dung) |
| `Chunk.data` | 60 KiB | Bên nhận gửi `TransferError{code: chunk_too_large}` |
| Tổng `ClipboardUpdate.items[].data` | 60 KiB | Bên gửi không gửi; UI báo clipboard quá lớn |
| `CursorState.image_png` | 32 KiB | Agent thu nhỏ ảnh con trỏ |
| `ActionRequest.args` | 4 KiB | `ActionResult{ok: false, error: "args_too_large"}` |

Một `Chunk` 60 KiB, kể cả `transfer_id` và `offset`, mã hóa ra dưới 64 KiB; test `server/test/contract` kiểm tra điều này.

### 1.5 Thời gian

Đây là giá trị ban đầu, chỉnh được bằng cấu hình server.

| Tên | Giá trị | Ý nghĩa |
|---|---|---|
| Hạn `Hello` | 10 giây | Từ lúc WebSocket agent mở tới lúc nhận `Hello`; quá hạn đóng `4401` |
| Hạn `AuthResponse` | 10 giây | Từ lúc gửi `AuthChallenge`; quá hạn đóng `4401`. Mỗi nonce chỉ dùng một lần |
| `heartbeat_interval_s` | 20 giây | Agent gửi `Heartbeat` theo chu kỳ này |
| Mất agent | 60 giây | Không nhận frame nào trong 3 chu kỳ: server đóng kết nối, thiết bị chuyển `OFFLINE` |
| Ping viewer | 20 giây | Viewer gửi `Ping`; server đóng kết nối sau 60 giây im lặng |
| Hạn `SessionGrant` | 30 giây | Viewer phải gửi `SessionJoin` trước `expires_at` |
| Hạn agent nhận phiên | 15 giây | Từ lúc tạo phiên (`POST /sessions`) tới `SessionAccept`; quá hạn kết thúc với `AGENT_TIMEOUT` (P08) |
| Hạn ICE | 30 giây | Từ offer tới khi kết nối; quá hạn kết thúc với `ICE_FAILED` |
| Ân hạn mất WebSocket | 30 giây | Viewer hoặc agent mất WebSocket khi đang có phiên: chờ kết nối lại trước khi kết thúc với `VIEWER_LOST` hoặc `AGENT_LOST` |
| Thời lượng tối đa | 12 giờ | Kết thúc với `MAX_DURATION` |
| Backoff kết nối lại | 1 s, 2 s, 4 s… tối đa 60 s, ±20% ngẫu nhiên | Áp dụng cho cả agent và viewer |
| Token enrollment | 1 giờ, dùng một lần | |
| Credential TURN | 10 phút | Phiên dài hơn phải được cấp credential mới (xem BACKLOG) |

## 2. Các luồng

### 2.1 Enrollment

Người dùng tạo token bằng CLI trên server rồi nhập vào app trên Mac. Private key được tạo trong Secure Enclave và không bao giờ rời khỏi Mac.

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant CLI as server admin
  participant App as RDesk.app
  participant S as Server
  U->>CLI: admin token create --label ... --ttl 1h --max-uses 1
  CLI->>S: tạo token (lưu SHA-256, mặc định hạn 1 giờ, dùng 1 lần)
  CLI-->>U: token (chỉ hiện một lần)
  U->>App: nhập token
  App->>S: POST /v1/agent/enroll/preview {token}
  S-->>App: {org_name, account_masked, expires_at}
  App->>U: xác nhận tổ chức và tài khoản
  U->>App: đồng ý
  App->>App: tạo khóa P-256 (Secure Enclave, dự phòng Keychain)
  App->>S: POST /v1/agent/enroll {token, public_key, key_alg, device_name, ...}
  S->>S: một transaction: khóa dòng token, kiểm tra, tăng used_count, lưu public key, ghi audit
  S-->>App: 201 {device_id, status: active | pending}
  App->>App: lưu device_id
```

Lỗi: token lạ, đã thu hồi, hết hạn hoặc hết lượt dùng đều trả `404 token_invalid` với cùng một nội dung, nên bên ngoài
không phân biệt được lý do (lý do chỉ nằm trong audit `token.rejected`). Cả hai endpoint đều bị giới hạn tần suất theo IP
(`RDESK_ENROLL_RATE`, mặc định `10/1m`, vượt thì `429 rate_limited` kèm `Retry-After`).

Quy tắc:

- Token có dạng `rdt_` + base62 của 32 byte ngẫu nhiên (47 ký tự). Server chỉ lưu SHA-256; token không bao giờ có trong
  response hay log (audit chỉ ghi 6 ký tự đầu).
- `preview` không tiêu lượt dùng. `expires_at` là `null` với token `--ttl never`.
- `public_key` phải là SPKI DER P-256 ở dạng chuẩn (server mã hóa lại và so sánh từng byte). Cùng một khóa không enroll được
  hai lần. `key_alg` chỉ nhận `ecdsa-p256`, `platform` chỉ nhận `macos`.
- Tên thiết bị được làm sạch (bỏ ký tự điều khiển và ký tự định dạng, gộp khoảng trắng) và cắt còn 64 ký tự.
- Request bị từ chối vì khóa hoặc trường sai (400) không tiêu lượt dùng của token.
- Token tạo với `--require-approval` cho ra thiết bị `pending`; thiết bị chỉ xác thực được sau `admin device approve`.

### 2.2 Xác thực agent

```mermaid
sequenceDiagram
  participant A as Agent
  participant S as Server
  A->>S: WSS /v1/agent/ws
  A->>S: AgentFrame{Hello{device_id, agent_version, os_version}}
  S->>A: ServerFrame{AuthChallenge{nonce (32 byte), server_time_ms}}
  A->>A: ký "rdesk-agent-auth-v1" ‖ nonce ‖ device_id
  A->>S: AgentFrame{AuthResponse{signature}}
  alt chữ ký đúng, thiết bị active
    S->>A: ServerFrame{AuthOk{heartbeat_interval_s, device_name}}
    S->>S: thiết bị ONLINE; đóng kết nối cũ cùng device_id bằng 4409
    A->>S: StateUpdate{ACTIVE, permissions_missing}
  else thiết bị đã bị thu hồi
    S->>A: ServerFrame{Revoked}
    S--xA: đóng 4403
  else chữ ký sai hoặc device_id lạ
    S--xA: đóng 4401
  end
```

- Nonce 32 byte, sống 30 giây, dùng một lần: mỗi lần `Verify` (đúng hay sai) đều tiêu nonce. Nonce được giữ trong bộ
  nhớ của process (Phase 1 chạy một process). `IssueChallenge(device_id)` trả nonce, gateway giữ nonce theo từng kết nối
  và đưa lại cho `Verify(device_id, nonce, signature)`; nhờ vậy hai kết nối cùng `device_id` không giẫm lên nhau.
- Server kiểm tra chữ ký **trước** trạng thái: chỉ người giữ private key mới biết thiết bị đã bị thu hồi (`4403`);
  người khác nhận `4401` như mọi lỗi xác thực khác. Thiết bị `pending` cũng bị `4403` sau khi chữ ký đúng.
- Vector kiểm thử dùng chung với Swift: `server/testdata/p256_vectors.json`.
- Chữ ký: ECDSA P-256 với SHA-256, mã hóa DER. Chuỗi được ký là byte UTF-8 của `rdesk-agent-auth-v1`, nối với 32 byte nonce, nối với byte UTF-8 của `device_id`.
- Trước khi xác thực xong, server chỉ chấp nhận `Hello` và `AuthResponse`; frame khác bị đóng `4400`.
- Agent không bao giờ tắt kiểm tra TLS (CLAUDE.md §7.6).

### 2.3 Presence

```mermaid
sequenceDiagram
  participant V as Viewer
  participant S as Server
  participant A as Agent
  V->>S: WSS /v1/viewer/ws (cookie, Origin)
  V->>S: ViewerFrame{SubscribeDevices}
  S->>V: DevicePresence cho từng thiết bị (trạng thái hiện tại)
  A->>S: AuthOk xong
  S->>V: DevicePresence{ONLINE}
  A->>S: StateUpdate{WILL_SLEEP}
  S->>V: DevicePresence{SLEEP}
  Note over A,S: Mac ngủ, WebSocket đứt
  A->>S: kết nối lại sau khi thức
  A->>S: StateUpdate{DID_WAKE}
  S->>V: DevicePresence{ONLINE}
  Note over A,S: 60 giây không có frame
  S->>V: DevicePresence{OFFLINE}
```

- `since_ms` là lúc chuyển sang trạng thái hiện tại; `last_seen_ms` là frame cuối nhận từ agent.
- Mất kết nối sau `WILL_SLEEP` giữ trạng thái `SLEEP` tối đa 12 giờ rồi mới chuyển `OFFLINE`. Mất kết nối không báo trước chuyển `OFFLINE`.
- Server chỉ gửi thiết bị thuộc tổ chức của người dùng.

### 2.4 Bắt đầu phiên

```mermaid
sequenceDiagram
  participant V as Viewer
  participant S as Server
  participant A as Agent
  V->>S: POST /v1/devices/{id}/sessions
  alt thiết bị đang có phiên
    S-->>V: 409 session_active (kèm holder)
  else thiết bị không sẵn sàng
    S-->>V: 409 device_unavailable
  else
    S->>S: giữ khóa phiên, tạo credential TURN
    S-->>V: 201 {session_id, ice_servers, expires_at}
    V->>S: ViewerFrame{SessionJoin{session_id}}
    S->>A: ServerFrame{SessionRequest{session_id, ice_servers, viewer_user_agent, requested_preset}}
    alt agent nhận
      A->>S: SessionAccept
      S->>V: SessionReady
      A->>A: hiện chỉ báo đang bị điều khiển
      Note over V,A: tiếp tục ở 2.5
    else agent từ chối
      A->>S: SessionReject{reason}
      S->>V: SessionEnded{ERROR}
    else quá 10 giây
      S->>V: SessionEnded{AGENT_TIMEOUT}
    end
  end
```

`SessionJoin` chỉ được chấp nhận từ đúng người dùng đã nhận `SessionGrant` và trước `expires_at`. Mọi lần bắt đầu, từ chối và kết thúc đều ghi vào `audit_logs`.

### 2.5 SDP và ICE trickle

Agent luôn tạo offer: một video track `sendonly` (ưu tiên H.264) và sáu DataChannel. Server chuyển nguyên `Signal` giữa hai bên sau khi kiểm tra `session_id` thuộc đúng kết nối.

```mermaid
sequenceDiagram
  participant V as Viewer
  participant S as Server
  participant A as Agent
  A->>S: Signal{SdpOffer}
  S->>V: Signal{SdpOffer}
  V->>S: Signal{SdpAnswer}
  S->>A: Signal{SdpAnswer}
  par mỗi bên gửi candidate ngay khi có
    A->>S: Signal{IceCandidate}
    S->>V: Signal{IceCandidate}
  and
    V->>S: Signal{IceCandidate}
    S->>A: Signal{IceCandidate}
  end
  Note over V,A: DTLS-SRTP, P2P hoặc qua TURN
  A->>S: SessionConnected{connection_type}
  opt kết nối đứt hơn 5 giây
    V->>S: Signal{IceRestartRequest}
    S->>A: Signal{IceRestartRequest}
    A->>S: Signal{SdpOffer (ICE restart)}
    S->>V: Signal{SdpOffer}
  end
```

DataChannel:

| Label | Cấu hình | Message |
|---|---|---|
| `input-motion` | unordered, `maxRetransmits=0` | `InputEvent` chỉ chứa `PointerMove` |
| `input` | ordered, reliable | `InputEvent` các loại còn lại |
| `cursor` | unordered, `maxRetransmits=0` | `CursorState`: hình con trỏ của Mac; trình duyệt tự vẽ, video không có con trỏ |
| `clipboard` | ordered, reliable | `ClipboardMessage` |
| `file` | ordered, reliable | `FileMessage` |
| `control` | ordered, reliable | `ControlMessage` |

Quy ước input:

- Tọa độ là số thực trong [0, 1] theo khung video, gốc ở góc trên bên trái.
- `Wheel.dx/dy` tính bằng pixel CSS, giữ nguyên dấu của `WheelEvent` trên trình duyệt (dương = cuộn xuống/sang phải).
  Viewer đổi `deltaMode` dòng sang pixel (16 px một dòng). Agent đảo dấu khi tạo sự kiện cuộn của macOS.
- Phím gửi theo W3C `KeyboardEvent.code`; agent tự ánh xạ sang mã phím macOS. Viewer không gửi `KeyboardEvent.key`
  (agent không cần, và không nên có ký tự gõ đi kèm).
- Viewer có công tắc Ctrl → Cmd (bật mặc định): đổi `ControlLeft/Right` thành `MetaLeft/Right` và bit Control thành Meta
  trước khi gửi, để phím tắt quen tay trên Windows chạy đúng trên Mac.
- `Key.modifiers` là OR của `Modifier` (Shift 1, Control 2, Alt 4, Meta 8, CapsLock 16).
- Agent bỏ `PointerMove` có `seq` nhỏ hơn cái đã xử lý.
- Viewer gửi `ReleaseAll` khi tab mất focus, khi ẩn tab và trước khi kết thúc phiên.

Quy ước con trỏ:

- Video không vẽ con trỏ. Agent đọc hình con trỏ hệ thống mỗi 50 ms và gửi `CursorState` khi hình đổi, và gửi lại mỗi
  giây vì kênh `cursor` không truyền lại gói mất. Mỗi message đều kèm `image_png` (1 pixel mỗi point) và hotspot.
- Viewer dùng ảnh đó làm CSS `cursor` của vùng màn hình, nên con trỏ đi theo chuột ngay, không chờ một vòng mạng.
  Ảnh lớn hơn 128 px thì dùng con trỏ mặc định. `x`, `y` hiện chỉ để tham khảo.

### 2.6 Takeover

```mermaid
sequenceDiagram
  participant V2 as Viewer mới
  participant S as Server
  participant V1 as Viewer cũ
  participant A as Agent
  V2->>S: POST /v1/devices/{id}/sessions
  S-->>V2: 409 session_active {holder}
  V2->>V2: hỏi người dùng, nhập TOTP
  V2->>S: POST /v1/devices/{id}/sessions/takeover {totp_code}
  alt TOTP sai
    S-->>V2: 403 totp_invalid
  else
    S->>A: SessionEnd{phiên cũ, TAKEN_OVER}
    S->>V1: SessionEnded{TAKEN_OVER}
    S--xV1: đóng WebSocket 4409
    S->>S: ghi audit, giữ khóa cho phiên mới
    S-->>V2: 201 SessionGrant
    Note over V2,A: tiếp tục như 2.4 từ SessionJoin
  end
```

Agent đóng peer connection cũ và nhả mọi phím, nút đang giữ trước khi nhận `SessionRequest` mới.

### 2.7 Kết thúc phiên

```mermaid
sequenceDiagram
  participant V as Viewer
  participant S as Server
  participant A as Agent
  alt viewer ngắt
    V->>S: DELETE /v1/sessions/{id} (hoặc ViewerFrame{SessionEnd{USER_DISCONNECT}})
    S->>A: SessionEnd{USER_DISCONNECT}
  else người dùng ngắt ngay tại Mac
    A->>S: SessionEnd{AGENT_DISCONNECT}
    S->>V: SessionEnded{AGENT_DISCONNECT}
  else ICE thất bại (peer mất kết nối quá 20 giây mà ICE restart không cứu được)
    A->>S: SessionEnd{ICE_FAILED}
    S->>V: SessionEnded{ICE_FAILED}
  else mất WebSocket quá 30 giây, hoặc quá 12 giờ
    S->>A: SessionEnd{VIEWER_LOST / AGENT_LOST / MAX_DURATION}
    S->>V: SessionEnded{...}
  end
  A->>A: nhả mọi phím, đóng peer connection, tắt chỉ báo
  S->>S: nhả khóa phiên, ghi audit
```

`DELETE /v1/sessions/{id}` cho một phiên đã kết thúc vẫn trả `204`. Khi server tắt, mọi phiên kết thúc với `SERVER_SHUTDOWN` và WebSocket đóng `1001`.

### 2.8 Clipboard

```mermaid
sequenceDiagram
  participant V as Viewer
  participant A as Agent
  Note over V: người dùng copy trên laptop, rồi focus vào tab
  V->>V: đọc clipboard (cần quyền của trình duyệt)
  V->>A: ClipboardUpdate{seq: 5, origin: VIEWER, items}
  A->>A: ghi NSPasteboard, nhớ hash nội dung
  A->>V: ClipboardAck{seq: 5}
  Note over A: người dùng copy trên Mac
  A->>A: NSPasteboard.changeCount đổi, hash khác cái vừa nhận
  A->>V: ClipboardUpdate{seq: 9, origin: AGENT, items}
  V->>V: ghi clipboard của trình duyệt
  V->>A: ClipboardAck{seq: 9}
```

- Chống vòng lặp: bên nhận không gửi ngược nội dung vừa nhận (so nội dung).
- Hiện chỉ hỗ trợ `text/plain` (UTF-8). `text/html` và `image/png` để sau. Tối đa 60 KiB mỗi lần; lớn hơn thì không gửi.
- Agent chỉ gửi những gì được copy **trong** phiên, không gửi nội dung có sẵn lúc bắt đầu. Agent bỏ qua nội dung có kiểu
  `org.nspasteboard.ConcealedType`, `TransientType` hoặc `AutoGeneratedType` (trình quản lý mật khẩu đánh dấu).
- Dán từ trình duyệt: khi người dùng bấm phím tắt dán của máy mình (Ctrl+V trên Windows), viewer lấy chữ từ sự kiện
  `paste`, gửi `ClipboardUpdate`, rồi giữ phím V và mọi phím sau nó cho tới khi nhận `ClipboardAck` (tối đa 1 giây).
  Agent ghi NSPasteboard **trước** khi gửi ack. Vì `clipboard` và `input` là hai kênh khác nhau, thứ tự này bảo đảm
  Mac dán đúng nội dung mới. Nếu sau 150 ms không có sự kiện `paste` (Chrome chỉ bắn sự kiện này cho phím tắt dán của
  nền tảng), viewer gửi phím đi luôn.
- Chiều Mac → trình duyệt: viewer ghi bằng `navigator.clipboard.writeText` khi trang đang có focus; nếu không, chờ tới
  lần focus kế tiếp.
- Nội dung clipboard không đi qua server và không bao giờ được ghi log.

### 2.9 Upload và download có resume

Mỗi transfer được nhận diện bằng một `transfer_id` do bên gửi sinh.
Trong yêu cầu này, `transfer_id` được tính theo `SHA-256(tên file || kích thước || lastModified)` và viết dưới dạng chuỗi UUID (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`) — giá trị ổn định qua các lần khởi động lại và dùng để quét lại file `.part` để resume.

Upload (từ laptop lên Mac):

```mermaid
sequenceDiagram
  participant V as Viewer
  participant A as Agent
  V->>A: UploadStart{transfer_id, name, size, dest_dir}
  A->>A: kiểm tra thư mục và dung lượng, tìm file tạm cùng transfer_id
  A->>V: UploadReady{transfer_id, offset}
  loop từ offset
    V->>A: Chunk{transfer_id, offset, data ≤ 60 KiB}
    A->>V: ChunkAck{transfer_id, offset sau chunk}
    note right of A: gửi ChunkAck ít nhất một lần mỗi 1 MiB đã ghi (có thể gửi thường xuyên hơn)
  end
  V->>A: TransferComplete{transfer_id, sha256}
  alt sha256 khớp
    A->>A: đổi file tạm thành file thật
    A->>V: TransferComplete{transfer_id, sha256}
  else không khớp
    A->>V: TransferError{code: checksum_mismatch}
  end
  Note over V,A: Mất kết nối giữa chừng: gửi lại UploadStart với cùng transfer_id,<br>agent trả UploadReady với offset đã ghi được
```

Download (từ Mac về laptop):

```mermaid
sequenceDiagram
  participant V as Viewer
  participant A as Agent
  V->>A: ListDir{request_id, path}
  A->>V: DirListing{request_id, entries}
  V->>A: DownloadRequest{transfer_id, path, offset: 0}
  A->>V: DownloadStart{transfer_id, name, size}
  loop
    A->>V: Chunk{transfer_id, offset, data}
    V->>A: ChunkAck{transfer_id, offset sau chunk}
    note right of V: gửi ChunkAck ít nhất một lần mỗi 1 MiB đã nhận
  end
  A->>V: TransferComplete{transfer_id, sha256}
  Note over V,A: Resume: DownloadRequest cùng transfer_id, offset = số byte đã nhận
```

Kiểm soát luồng:
- `Chunk.data` tối đa 60 KiB (cùng `transfer_id` và `offset` mã hóa dưới 64 KiB).
- Bên gửi giám sát `bufferedAmount` của DataChannel: tạm dừng khi `> 8 MiB`, chạy tiếp khi `< 2 MiB`. `bufferedAmount` là điều khiển chính; số lượng Chunk chưa ack (ví dụ cửa sổ 16 chunk ≈ 960 KiB) chỉ làm giảm đồng bộ, không làm nghẽn bên gửi.
- Bên nhận gửi `ChunkAck` ít nhất một lần mỗi 1 MiB dữ liệu đã ghi/nhận.

`transfer_id` và danh sách thư mục:
- `transfer_id = SHA-256(tên file + kích thước + lastModified)`, ổn định qua các lần reload của trình duyệt.
- Tệp tạm upload lưu dưới dạng `.<transfer_id>.part` kèm sidecar metadata `.<transfer_id>.part.json` (tên, kích thước, thư mục đích) dùng để khôi phục sau khi helper khởi động lại.
- Trùng tên file đích: thêm hậu tố ` (1)`, ` (2)`… vào tên trước phần mở rộng.
- Mac chỉ đọc/ghi trong danh sách thư mục được phép (mặc định: Desktop, Documents, Downloads; cấu hình được trong Cài đặt). Đường dẫn đưa vào `UploadStart.dest_dir` hoặc `DownloadRequest.path` phải nằm trong một thư mục này; chuẩn hóa (absolute, giải symlink, chuẩn hóa `..`); từ chối path traversal `../`, đường dẫn tuyệt đối ngoài danh sách, và symlink thoát ra ngoài (`permission_denied`).
- Agent xóa file tạm chưa hoàn tất sau 24 giờ.

Lỗi:
- Mã lỗi `TransferError.code`: `not_found`, `permission_denied`, `no_space`, `exists`, `checksum_mismatch`, `chunk_too_large`, `offset_mismatch`, `internal`.
- Hai bên có thể gửi `TransferCancel` bất cứ lúc nào.
- Nội dung file không đi qua server và không được ghi log.

Toàn vẹn dữ liệu:
- Cả hai phía tính SHA-256 tăng dần khi nhận/ghi chunk (trên web dùng `hash-wasm`).
- Ở `TransferComplete`, bên gửi kèm `sha256` của toàn bộ tệp; bên nhận so sánh. Trùng nhau → chốt file; khác nhau → `TransferError{code: checksum_mismatch}`, xóa file tạm.

Mất kết nối giữa phiên:
- Khi DataChannel mở lại (sau ICE restart hoặc viewer join lại phiên), các transfer chưa hoàn tất tự resume: bên gửi gửi lại `UploadStart`/`DownloadRequest` cùng `transfer_id` và offset mới nhất đã ghi được; bên nhận trả `UploadReady{offset}` hoặc `DownloadStart` cùng size để bắt đầu lại từ đúng vị trí.

### 2.10 Thu hồi thiết bị

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant CLI as server admin
  participant S as Server
  participant A as Agent
  participant V as Viewer
  U->>CLI: admin device revoke {device_id}
  CLI->>S: đánh dấu revoked, ghi audit
  opt đang có phiên
    S->>A: SessionEnd{DEVICE_REVOKED}
    S->>V: SessionEnded{DEVICE_REVOKED}
  end
  S->>A: ServerFrame{Revoked}
  S--xA: đóng 4403
  S->>V: DevicePresence{OFFLINE}
  A->>A: ngừng kết nối lại, xóa khóa, báo "đã bị thu hồi"
  Note over A,S: Lần kết nối sau (nếu có) cũng bị đóng 4403
```

Cùng luồng này cũng chạy khi:
- token đã dùng để đăng ký Mac bị thu hồi trên web hoặc bằng CLI;
- người dùng sở hữu Mac bị xóa;
- quyền truy cập của Mac hết hạn ([ADR-0016](adr/0016-token-bounds-device-access.md)).

Khi hết hạn, gateway phát hiện qua vòng quét định kỳ. Lần xác thực sau của thiết bị quá hạn cũng nhận `4403`.

Muốn dùng lại Mac đó thì phải enroll lại với token mới, và phải sinh khóa mới: public key của thiết bị đã thu hồi vẫn nằm
trong database nên không enroll lại được bằng khóa cũ.

Service phát sự kiện `device.revoked` (`RevokedEvent{OrgID, DeviceID}`) lên Bus sau khi transaction commit. Bus hiện chạy
trong bộ nhớ của process, nên lệnh `admin device revoke` chạy ở process CLI **chưa** ngắt được kết nối đang mở của server;
P08 phải xử lý việc này (xem BACKLOG). Chạy lại `revoke` trên thiết bị đã thu hồi vẫn thành công và phát lại sự kiện.

## 3. Mã lỗi

Dùng chung cho `Problem.code` của REST và `ErrorInfo.code` của WebSocket.

| Mã | HTTP | Ý nghĩa |
|---|---|---|
| `invalid_request` | 400 | Body hoặc tham số sai |
| `unauthenticated` | 401 | Chưa đăng nhập hoặc phiên hết hạn |
| `invalid_credentials` | 401 | Sai email hoặc mật khẩu |
| `totp_invalid` | 401, 403 | Sai mã TOTP (403 khi takeover) |
| `forbidden` | 403 | Không có quyền |
| `origin_rejected` | 403 | Origin không hợp lệ hoặc thiếu `X-RDesk-Request` |
| `not_found` | 404 | Không tồn tại, hoặc thuộc tổ chức khác |
| `token_invalid` | 404 | Token enrollment lạ, đã thu hồi, hết hạn hoặc hết lượt |
| `device_revoked` | (WS) | Thiết bị đã bị thu hồi (chỉ báo cho bên giữ khóa) |
| `device_pending` | (WS) | Thiết bị chưa được duyệt |
| `device_not_pending` | 409 | Duyệt một thiết bị không ở trạng thái `pending` (CLI) |
| `session_active` | 409 | Thiết bị đang có phiên |
| `device_unavailable` | 409 | Thiết bị offline, đang ngủ hoặc bị thu hồi |
| `no_active_session` | 409 | Takeover khi không có phiên nào |
| `rate_limited` | 429 | Vượt giới hạn tần suất |
| `version_unsupported` | (WS) | `version` của envelope không được hỗ trợ |
| `session_not_joinable` | (WS) | `SessionJoin` sai người, sai phiên hoặc quá hạn |

## 4. Những gì không bao giờ được ghi log

Phím gõ, `TextInput`, nội dung clipboard, nội dung file, mật khẩu, token, TOTP secret, chữ ký và nonce (CLAUDE.md §7.3). Khi cần nhận diện token, chỉ ghi 6 ký tự đầu.
