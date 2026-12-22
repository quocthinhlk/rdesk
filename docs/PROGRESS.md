# Tiến độ

Trạng thái: **Xong**, **Đang làm**, **Chờ đo** (code xong, thiếu số liệu thật), **Chưa làm**.
Tên của các prompt chưa nhận để trống, sẽ điền khi có.

| Prompt | Nội dung | Trạng thái | Ngày | Tag |
|---|---|---|---|---|
| P00 | Bối cảnh chung (CLAUDE.md) | Xong | 2026-12-17 | |
| P01 | Spike kiểm tra mạng | Chờ đo | 2026-12-17 | |
| P02 | Spike capture và stream | Chờ đo | 2026-12-18 | |
| P03 | Khung monorepo và CI | Chờ CI (đã pass `task check` ở máy dev) | 2026-12-18 | |
| P04 | Contract (OpenAPI, Protobuf) | Chờ CI (đã pass `task check` ở máy dev) | 2026-12-18 | |
| P05 | Nền tảng server (platform, schema, CLI, Docker) | Chờ CI (đã pass `task check` ở máy dev) | 2026-12-18 | |
| P06 | Identity và tenancy (đăng nhập, TOTP, phiên, CLI) | Chờ CI (đã pass `task check` ở máy dev) | 2026-12-18 | |
| P07 | Thiết bị và enrollment (token, enroll, challenge P-256, quản lý) | Chờ CI (đã pass test và lint trên máy dev, chưa chạy `-race`, `mac:*`, `buf breaking`) | 2026-12-18 | |
| P08 | Gateway agent/viewer, presence, khóa phiên, signaling, phiên điều khiển | Chờ CI (đã pass test tích hợp và lint trên máy dev; chưa chạy `-race` vì máy dev không có gcc) | 2026-12-18 | |
| P09 | Agent giả (fakeagent): WebRTC, 6 DataChannel, file có resume, debug HTTP, e2e, CI | Chờ CI (đã pass test tích hợp trên máy dev; chưa chạy `-race`) | 2026-12-18 | |
| P10 | Web client: khung, gói dùng chung (ui, api-client), đăng nhập + TOTP | Chờ CI (đã pass lint, tsc, Vitest, Playwright trên máy dev) | 2026-12-19 | |
| P11 | Màn hình thiết bị: ViewerConnection, store presence, Connect/Disconnect, takeover | Chờ CI (đã pass lint, tsc, Vitest, Playwright trên máy dev) | 2026-12-19 | |
| A1 | Đợt 1: tài khoản theo username, `/admin`, cài TOTP lần đầu, quên mật khẩu, token trên web có thời hạn (ADR-0015, ADR-0016) | Chờ CI (đã pass `task check` và 15/15 Playwright trên máy dev) | 2026-12-21 | |
| A2 | Đợt 2: app Mac nhập token, kết nối WSS, cài đặt (tự khởi động, mở cửa sổ, giữ Mac thức, thông báo phiên) (ADR-0017) | Chờ CI (đã pass `task mac:*`, test thật với server e2e; giao diện cần kiểm trên máy thật) | 2026-12-22 | |
| A3 | Đợt 3: chữ hiển thị tiếng Anh; web điều khiển phiên (video, chuột, phím, Ctrl → Cmd, chất lượng); Mac capture màn hình chính, WebRTC H.264, input CGEvent, chỉ báo đỏ + Disconnect | Chờ đo (đã pass `task mac:*`, Vitest, Playwright với fakeagent, loopback WebRTC; phiên thật cần kiểm trên máy thật) | 2026-12-22 | |
| A4 | Trang công khai self learning: trang chủ, danh sách và trang chi tiết 12 khóa học ở 4 danh mục, 150 bài học có nội dung, quiz và tiến độ, lộ trình nghề nghiệp, logo chip, không có link vào app; trang đăng nhập gọn | Chờ CI (đã pass `task check`, Vitest, Playwright trên máy dev) | 2026-12-22 | |
| P12 | | Chưa làm | | |
| P13 | | Chưa làm | | |
| P14 | | Chưa làm | | |
| P15 | | Chưa làm | | |
| P16 | | Chưa làm | | |
| P17 | | Chưa làm | | |
| P18 | | Chưa làm | | |
| P19 | | Chưa làm | | |
| P20 | | Chưa làm | | |
| P21 | | Chưa làm | | |
| P22 | | Chưa làm | | |
| P23 | | Chưa làm | | |
| P24 | | Chưa làm | | |

## Việc còn mở

- **P01:** đo từ máy công ty và Mac ở nhà, điền ma trận, chốt [ADR-0011](adr/0011-turn-transport.md). Xem [báo cáo](poc/P01-network.md).
- **P02:** đo từ công ty, quan sát Lock Screen và màn hình ngủ, chốt [ADR-0012](adr/0012-libwebrtc-package.md). Xem [báo cáo](poc/P02-media.md).
- **A3:** cấp Screen Recording và Accessibility cho helper rồi thử phiên thật từ Chrome: video, chuột, phím, cuộn, chỉ báo
  đỏ, Disconnect, Lock Screen. Ghi kết quả vào [ADR-0012](adr/0012-libwebrtc-package.md) và [ADR-0014](adr/0014-tcc-permissions.md).
- **A1:** code WIP không build của commit 9490842 đã được chuyển sang `spikes/wip-9490842/` (xem README trong đó); Đợt 2 và 3 lấy lại từ đây.
