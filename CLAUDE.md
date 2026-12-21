# RDesk — Bối cảnh chung (P00)

## 1. Mục tiêu
RDesk là hệ thống remote desktop tự host. Người dùng điều khiển hoàn toàn một MacBook cá nhân đặt ở nhà
từ trình duyệt Chrome/Edge trên laptop Windows của công ty. Laptop công ty không được cài phần mềm
hay extension. MacBook và laptop Windows luôn ở hai mạng Internet khác nhau.

Phase 1 (bản cá nhân) gồm 3 thành phần:
  (1) backend server viết bằng Go,
  (2) app macOS viết bằng Swift,
  (3) web client viết bằng React.
Phase 1 KHÔNG làm: website thương mại, trang đăng ký công khai, billing, agent Windows, multi-region, Redis.
Có trang /admin tối giản: quản trị viên tạo và quản lý tài khoản người dùng, không thấy thiết bị (ADR-0015).
Tuy vậy, mọi thiết kế phải giữ được đường mở rộng thành SaaS multi-tenant mà không phải viết lại.

## 2. Kiến trúc
```
  Chrome/Edge (web client)
     | HTTPS: REST /v1 · WSS /v1/viewer/ws · WebRTC (P2P hoặc TURN)
     v
  VPS Ubuntu 4GB (Docker Compose)
     nginx (TLS, ADR-0018) -> server Go (--role=all: REST API + Gateway WS + CLI admin)
     PostgreSQL · coturn (STUN/TURN, credential HMAC ngắn hạn)
     ^
     | WSS /v1/agent/ws — agent chủ động kết nối ra (outbound), xác thực bằng chữ ký P-256
  MacBook: RDesk.app (menu bar UI) + RDeskSessionHelper (LaunchAgent: kết nối, capture, media, input)
```

Nguyên tắc:
- Agent luôn chủ động kết nối outbound. Không mở port nào ở router nhà.
- Server chỉ điều phối: auth, thiết bị, presence, session lock, signaling, cấp TURN credential, audit.
  Server KHÔNG xử lý media, KHÔNG lưu nội dung clipboard hay file.
- Media và DataChannel đi trực tiếp giữa trình duyệt và agent (P2P, hoặc qua TURN).
  Kết nối được mã hóa end-to-end bằng DTLS-SRTP.
- Server là một modular monolith: 1 binary, chạy với --role=all|api|gateway (Phase 1 dùng all).
- Mọi nghiệp vụ nằm trong service layer. REST handler, WS handler và CLI đều gọi vào service layer.
- Contract-first: REST định nghĩa trong api/openapi.yaml; realtime và DataChannel định nghĩa bằng Protobuf trong proto/.

## 3. Công nghệ (cố định; muốn thay phải có ADR mới)
Server: Go (bản stable mới nhất) · net/http + chi · coder/websocket · pgx + sqlc + goose · oapi-codegen (strict server)
  · cobra (CLI) · caarlos0/env · log/slog · prometheus/client_golang · pquerna/otp · x/crypto/argon2
  · google/uuid (UUIDv7) · testcontainers-go · pion/webrtc v4 (CHỈ dùng trong fakeagent và spike)

Web: pnpm workspace · TypeScript strict · Vite · React 19 · React Router · TanStack Query · Zustand
  · Tailwind CSS + shadcn/ui (Radix) · lucide-react · openapi-typescript + openapi-fetch · @bufbuild/protobuf (protobuf-es)
  · hash-wasm · Vitest · Playwright · Biome

macOS: Swift 6 (strict concurrency) · SwiftUI + AppKit · macOS 14 trở lên, universal binary · XcodeGen
  · Swift Package Manager · ScreenCaptureKit · libwebrtc (xcframework `stasel/WebRTC` 159.0.0 = M159 qua SPM, pin exactVersion; ADR-0012)
  · VideoToolbox H.264 · CGEvent · NSPasteboard · CryptoKit (SecureEnclave.P256) · Keychain · SMAppService
  · NSXPCConnection · os.Logger · swift-protobuf · swift-format

Hạ tầng: Docker Compose · nginx (production, ADR-0018) · Caddy 2 (dev) · PostgreSQL (bản stable hiện hành) · coturn · GitHub Actions · go-task (Taskfile) · buf

## 4. Cấu trúc repo
```
/CLAUDE.md                 (bản sao của P00, luôn được cập nhật)
/Taskfile.yml
/proto/rdesk/v1/*.proto    buf.yaml, buf.gen.yaml
/api/openapi.yaml
/server/                   go.mod (module github.com/quocthinhlk/rdesk/server)
  cmd/server/              main: serve | migrate | admin ...
  cmd/fakeagent/
  internal/identity, tenancy, devices, remote, gateway, audit
    (mỗi module chia: handler/ service/ store/)
  internal/platform/       config, db, bus, presence, clock, ids, crypto, httpx, wsx, ratelimit
  db/migrations/  db/queries/  gen/api/  gen/proto/  test/integration/  testdata/
/web/
  packages/proto  packages/api-client  packages/ui  packages/session-core
  apps/viewer
/macos/
  project.yml (XcodeGen)  Config/*.xcconfig
  Apps/RDesk  Apps/RDeskSessionHelper
  Packages/RDProto AgentCore Transport DeviceIdentity Capture Media Input Clipboard Files Power Actions RDTesting
/deploy/                   docker-compose.dev.yml, docker-compose.prod.yml, Caddyfile.dev, nginx/, coturn/, scripts/
/docs/                     ARCHITECTURE.md, PROTOCOL.md, PROGRESS.md, BACKLOG.md, adr/, poc/, ops/, security/, testing/
/spikes/                   code PoC, không dùng cho production
```

## 5. Dữ liệu và đa tenant
- Mọi bảng nghiệp vụ có cột org_id. Mỗi người dùng có một organization riêng. Quản trị viên nền tảng tạo tài khoản ở /admin
  (seed admin/123456, bắt đổi mật khẩu và cài TOTP lần đầu) hoặc bằng CLI. Đăng nhập bằng username (ADR-0015).
- Token do người dùng tạo ở /tokens; 1 token = 1 Mac; hạn token là hạn truy cập của Mac (ADR-0016).
- Mọi truy vấn PHẢI lọc theo org_id. Không viết truy vấn nào bỏ qua org_id.
- ID dùng UUIDv7, sinh ở tầng ứng dụng.
- Danh sách bảng: organizations, users, memberships, web_sessions, enrollment_tokens, devices,
  remote_sessions, audit_logs.
- Token và session token chỉ lưu dưới dạng SHA-256. TOTP secret được mã hóa AES-256-GCM bằng RDESK_DATA_KEY.

## 6. Giao thức realtime (tóm tắt; chi tiết ở docs/PROTOCOL.md)
- WebSocket dùng binary frame. Mỗi frame là một message Protobuf AgentFrame / ServerFrame / ViewerFrame / ViewerServerFrame,
  mỗi message có: version, msg_id, correlation_id, ts_unix_ms.
- Xác thực agent: server gửi nonce 32 byte; agent ký bằng ECDSA P-256 + SHA-256, chữ ký dạng DER, trên chuỗi
  bytes(`rdesk-agent-auth-v1`) || nonce || bytes(device_id).
- Mã đóng WebSocket: 4400 bad request · 4401 chưa xác thực · 4403 bị cấm/revoked · 4409 bị kết nối mới thay thế · 4429 rate limit.
- Agent là bên tạo SDP offer: 1 video track sendonly + 6 DataChannel. Viewer trả answer. ICE trickle đi qua gateway.
- Các DataChannel (label: cấu hình → nội dung):
```
    input-motion: unordered, maxRetransmits=0 → di chuyển chuột
    input:        ordered, reliable           → phím, nút chuột, scroll, gõ chuỗi, ReleaseAll
    cursor:       unordered, maxRetransmits=0 → vị trí và hình dạng con trỏ của Mac
    clipboard:    ordered, reliable           → dữ liệu clipboard
    file:         ordered, reliable           → truyền file, duyệt thư mục
    control:      ordered, reliable           → chất lượng, resize, thống kê, trạng thái, hành động
```
- Tọa độ chuột được chuẩn hóa về [0,1] theo khung video. Phím gửi theo W3C KeyboardEvent.code; agent tự map sang kVK.
- Codec: ưu tiên H.264 (encode phần cứng bằng VideoToolbox), không dùng B-frame.

## 7. Bất biến bảo mật (KHÔNG được vi phạm)
1. Bắt buộc HTTPS/WSS. Cookie __Host-rdesk_session: HttpOnly, Secure, SameSite=Strict, Path=/.
   Ngoại lệ duy nhất: bản Debug của app Mac được nối http/ws tới localhost để thử với stack dev (ADR-0017).
2. Đăng nhập = mật khẩu (Argon2id) + TOTP bắt buộc. Chiếm phiên (takeover) phải nhập lại TOTP.
3. KHÔNG BAO GIỜ log: phím gõ, nội dung clipboard, nội dung file, mật khẩu, token, TOTP secret.
   Nếu cần log token thì chỉ log tiền tố 6 ký tự.
4. Không lưu mật khẩu macOS ở bất kỳ đâu. Mật khẩu Lock Screen chỉ đi qua DataChannel dưới dạng keystroke.
5. Private key của thiết bị không bao giờ rời khỏi Mac (Secure Enclave, dự phòng là Keychain).
6. Agent chỉ nhận lệnh qua kết nối WSS đã xác thực tới server RDesk. Không bao giờ tắt kiểm tra TLS.
7. Mỗi thiết bị tối đa 1 phiên điều khiển tại một thời điểm.
8. Kiểm tra Origin ở mọi request thay đổi trạng thái và mọi WS upgrade đến từ trình duyệt.
   Request REST không phải GET phải có header X-RDesk-Request: 1.
9. Khi đang có phiên, Mac luôn hiển thị chỉ báo đang bị điều khiển, và cho phép ngắt phiên ngay tại máy.
10. Mọi truy vấn và mọi message realtime đều phải kiểm tra quyền theo org_id và quyền sở hữu phiên.

## 8. Quy ước code
- Code, comment, tên định danh, commit message viết bằng tiếng Anh. Tài liệu trong docs/ viết bằng tiếng Việt.
- Mọi chữ hiển thị cho người dùng (web, app Mac, thông báo) viết bằng tiếng Anh; ngày giờ định dạng theo en-US.
- Commit theo Conventional Commits. Mỗi commit nhỏ và build được.
- Go: gofmt + golangci-lint; context là tham số đầu tiên; bọc lỗi bằng %w; không panic trong request path;
  lỗi trả về cho client theo RFC 9457 (application/problem+json).
- TS: strict mode, không dùng any, kiểm tra bằng Biome. session-core KHÔNG được import React.
- Swift: Swift 6 strict concurrency, dùng actor cho các pipeline. AgentCore không import AppKit hay ScreenCaptureKit
  mà chỉ phụ thuộc vào các protocol.
- Code sinh tự động được commit vào repo. CI chạy task gen và fail nếu có diff.
- Không thêm dependency ngoài danh sách ở §3 nếu chưa nêu lý do trong báo cáo.
- Thay đổi contract (openapi/proto) phải pass buf breaking và cập nhật đủ cả 3 phía.

## 9. Cách làm việc của agent
1. Đọc CLAUDE.md, docs/ARCHITECTURE.md, docs/adr/ và các file trong mục Đầu vào của prompt.
2. Trình bày kế hoạch ngắn (các bước, file sẽ tạo/sửa, rủi ro) TRƯỚC khi viết code.
3. Làm theo bước nhỏ. Sau mỗi bước, chạy build và test liên quan.
4. Không làm ngoài phạm vi prompt. Ý tưởng phát sinh ghi vào docs/BACKLOG.md.
5. Gặp điểm ⚠ hoặc yêu cầu mơ hồ: xác minh bằng thử nghiệm, hoặc dừng lại hỏi. Không giả định.
6. Trước khi kết thúc: chạy task check, cập nhật docs và docs/PROGRESS.md.

## 10. Định dạng báo cáo hoàn thành
- Tóm tắt (tối đa 5 dòng)
- Danh sách file đã tạo/sửa
- Bảng tiêu chí nghiệm thu: ĐẠT / CHƯA ĐẠT / CẦN KIỂM TRÊN MÁY THẬT, kèm bằng chứng (lệnh đã chạy + output rút gọn)
- Các lệnh để người dùng tự kiểm chứng
- Quyết định mới (ADR) nếu có
- Rủi ro, nợ kỹ thuật, việc còn để lại

## 11. Definition of Done chung
task check xanh (lint + test + kiểm tra diff code sinh) · không còn TODO không được theo dõi · docs đã cập nhật
· không có secret trong repo · không log dữ liệu nhạy cảm · đạt toàn bộ tiêu chí nghiệm thu của prompt.
