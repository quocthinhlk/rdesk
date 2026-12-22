# Kiến trúc RDesk

Tài liệu này tóm tắt hệ thống. Quy tắc bắt buộc nằm ở [CLAUDE.md](../CLAUDE.md); lý do của từng quyết định nằm trong [adr/](adr/).

## 1. Thành phần

```mermaid
flowchart TB
  subgraph Office["Laptop công ty"]
    Browser["Chrome/Edge<br>web client (React)"]
  end
  subgraph VPS["VPS Ubuntu (Docker Compose)"]
    Caddy["Caddy<br>TLS"]
    Server["server Go<br>--role=all<br>REST · Gateway WS · CLI"]
    PG[("PostgreSQL")]
    Coturn["coturn<br>STUN/TURN"]
    Caddy --> Server
    Server --> PG
  end
  subgraph Home["MacBook ở nhà"]
    App["RDesk.app<br>menu bar"]
    Helper["RDeskSessionHelper<br>kết nối · capture · media · input"]
    App <-->|XPC| Helper
  end
  Browser -->|"HTTPS REST /v1<br>WSS /v1/viewer/ws"| Caddy
  Helper -->|"WSS /v1/agent/ws<br>outbound, chữ ký P-256"| Caddy
  Browser <-.->|"WebRTC P2P"| Helper
  Browser <-.->|"WebRTC qua TURN"| Coturn
  Coturn <-.-> Helper
```

| Thành phần | Thư mục | Vai trò |
|---|---|---|
| Server | [server/](../server/) | Xác thực, thiết bị, presence, khóa phiên, signaling, cấp credential TURN, audit |
| Web client | [web/](../web/) | Đăng nhập, danh sách thiết bị, hiển thị video, gửi input |
| Agent macOS | [macos/](../macos/) | Capture, encode, nhận input, clipboard, file |
| Hạ tầng | [deploy/](../deploy/) | Compose, Caddy, coturn |
| Contract | [api/](../api/), [proto/](../proto/) | REST và giao thức realtime |

## 2. Nguyên tắc

1. **Agent chỉ kết nối ra ngoài.** Không mở cổng nào ở router nhà ([ADR-0004](adr/0004-device-key-challenge.md)).
2. **Server chỉ điều phối.** Media, clipboard và file đi thẳng giữa trình duyệt và agent; server không thấy nội dung ([ADR-0005](adr/0005-webrtc-p2p-turn.md)).
3. **Một binary, nhiều vai trò.** Nghiệp vụ nằm trong service layer, mọi cổng vào đều gọi xuống đó ([ADR-0001](adr/0001-go-modular-monolith.md)).
4. **Contract trước, code sau.** OpenAPI cho REST, Protobuf cho realtime, code sinh được commit ([ADR-0007](adr/0007-openapi-protobuf.md)).
5. **Sẵn sàng cho nhiều tenant.** `org_id` ở mọi bảng và mọi truy vấn ([ADR-0002](adr/0002-postgresql-org-id.md)).

## 3. Cấu trúc bên trong

### Server

```mermaid
flowchart LR
  REST["REST handler"] --> SVC
  WS["WS handler<br>(gateway)"] --> SVC
  CLI["CLI admin"] --> SVC
  SVC["service<br>identity · tenancy · devices<br>remote · gateway · audit"] --> Store["store<br>(sqlc)"]
  SVC --> Platform["platform<br>presence · bus · clock · crypto"]
  Store --> PG[("PostgreSQL")]
```

### Agent macOS

`RDesk.app` chỉ là giao diện. Mọi việc nặng chạy trong `RDeskSessionHelper`. `AgentCore` chứa logic và chỉ phụ thuộc vào protocol; các package `Capture`, `Media`, `Input`... hiện thực các protocol đó bằng API của hệ thống ([ADR-0003](adr/0003-native-swift-agent.md)).

Trong một phiên (Đợt 3):

| Thành phần | Vai trò |
|---|---|
| `AgentCore.SessionCoordinator` (actor) | Nhận yêu cầu phiên, tạo media, gửi offer, xử lý answer/ICE, ICE restart, kết thúc với `ICE_FAILED` sau 20 giây mất kết nối, gửi thống kê mỗi giây và `AgentStatus` |
| `Capture.ScreenCapturer` | ScreenCaptureKit, chỉ màn hình chính, có vẽ con trỏ; kích thước và fps theo preset |
| `Media.WebRTCPeer` | libwebrtc M159: 1 track video H.264 (VideoToolbox, không B-frame) sendonly và 6 DataChannel |
| `Input.MacInputInjector` (actor) | `KeyboardEvent.code` → kVK, chuột và cuộn bằng CGEvent; `releaseAll` khi phiên kết thúc |

`RDesk.app` nhận trạng thái phiên qua XPC. Trong suốt phiên, biểu tượng menu bar chuyển đỏ, menu và cửa sổ hiện
"Being controlled from …" kèm nút **Disconnect** (CLAUDE.md §7.9). `WebRTC.framework` được nhúng trong
`RDesk.app/Contents/Frameworks`; helper nạp nó qua `@executable_path/../Frameworks`.

### Web client

`apps/viewer` là ứng dụng React. Trang `/` là trang công khai "self learning" (selflearning.tech): 4 danh mục (Marketing, AI, Web development, Tech
foundations), 12 khóa học, mỗi khóa có trang riêng `/courses/:slug` (giới thiệu, kỹ năng, giáo trình theo module, dự án,
tài liệu miễn phí của nhà phát hành gốc), và `/courses?category=` để lọc. Mỗi bài (150 bài) có trang
`/courses/:slug/lessons/:module-:bài` gồm phần giảng, ý chính, bài tập và quiz; tiến độ học lưu trong `localStorage`
(`selflearning.progress`). Danh mục khóa nằm trong `apps/viewer/src/landing/catalog.ts`, nội dung bài nằm trong
`apps/viewer/src/landing/content/<slug>.ts` (mỗi khóa một chunk, chỉ tải khi mở bài), không gọi server. Test
`landing/content.test.ts` bắt nội dung khớp giáo trình và chỉ link tới tài liệu của khóa. Trang công khai có chế độ sáng/tối
(nút ở header, lưu ở `selflearning.theme`, mặc định theo hệ điều hành); chế độ sáng đổi bảng màu bằng biến CSS trong
`.site[data-theme="light"]` (`styles.css`), không ảnh hưởng giao diện RDesk sau khi đăng nhập. Không có link nào vào app; muốn đăng nhập thì gõ `/login`.
Người đã đăng nhập vào `/` được chuyển sang `/devices`; các trang `/courses` mở cho mọi người. Tiêu đề tab là
"selflearning.tech" hoặc "<khóa học> · self learning" ở trang công khai, "RDesk" sau khi đăng nhập. Logic phiên nằm trong `packages/session-core`, không phụ thuộc React ([ADR-0008](adr/0008-framework-free-session-core.md)). `packages/api-client` và `packages/proto` chứa code sinh từ contract.

## 4. Luồng chính

### Đăng ký thiết bị và kết nối agent

```mermaid
sequenceDiagram
  actor Admin as Người dùng
  participant W as Web /tokens
  participant Mac as RDeskSessionHelper
  participant S as Server
  Admin->>W: tạo token, chọn hạn (1 giờ … vĩnh viễn)
  W-->>Admin: token dùng cho một Mac (ADR-0016)
  Admin->>Mac: nhập token
  Mac->>Mac: tạo khóa P-256 (Secure Enclave)
  Mac->>S: enroll(token, public key)
  S-->>Mac: device_id
  Note over Mac,S: Mỗi lần kết nối
  Mac->>S: WSS /v1/agent/ws
  S-->>Mac: nonce 32 byte
  Mac->>S: ký("rdesk-agent-auth-v1" ‖ nonce ‖ device_id)
  S-->>Mac: đã xác thực, thiết bị online
```

### Đăng nhập và mở phiên điều khiển

```mermaid
sequenceDiagram
  participant B as Trình duyệt
  participant S as Server
  participant T as coturn
  participant M as Agent
  B->>S: POST /v1/login (mật khẩu + TOTP)
  S-->>B: cookie __Host-rdesk_session
  B->>S: mở phiên với thiết bị
  S->>S: giữ khóa phiên (tối đa 1 mỗi thiết bị)
  S-->>B: credential TURN ngắn hạn
  B->>S: WSS /v1/viewer/ws
  S->>M: yêu cầu bắt đầu phiên
  M->>S: SDP offer (video + 6 DataChannel)
  S->>B: chuyển offer
  B->>S: SDP answer
  S->>M: chuyển answer
  B-->>M: ICE trickle qua server
  B<<->>M: DTLS-SRTP: video, input, clipboard, file
  opt Không đi P2P được
    B<<->>T: relay
    T<<->>M: relay
  end
```

### Takeover

Khi thiết bị đang có phiên, người dùng phải nhập lại TOTP để chiếm. Server đóng phiên cũ với mã `4409`, mở phiên mới và ghi audit ([ADR-0009](adr/0009-single-session-takeover.md)).

## 5. Tài liệu liên quan

- Giao thức chi tiết: [PROTOCOL.md](PROTOCOL.md)
- Kết quả spike: [poc/](poc/)
- Vận hành: [ops/](ops/), bảo mật: [security/](security/), kiểm thử: [testing/](testing/)
