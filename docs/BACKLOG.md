# Backlog

Ý tưởng và việc phát sinh ngoài phạm vi prompt đang làm. Mỗi dòng ghi nguồn.

## Hạ tầng và mạng

- Tự nạp lại cert cho coturn khi Caddy gia hạn (P01).
- Đặt phần sau timestamp của TURN username theo phiên để `user-quota` có tác dụng (P01).
- Nếu dùng định tuyến SNI: bật PROXY protocol để Caddy thấy IP thật của client (P01).
- Gia hạn credential TURN cho phiên dài hơn TTL (P02).

## Media

- Thử truyền dữ liệu thật qua TURN, đo băng thông và độ ổn định (P01).
- Đo native@60 và thử capture đúng cỡ tấm nền thay vì cỡ render (P02).
- Thử low-latency rate control của VideoToolbox nếu độ trễ encode là nút thắt (P02).
- Tìm cách đặt playout delay không qua API deprecated (P02).

## Giao thức

- Clipboard lớn hơn 60 KiB: chia nhiều message hoặc đi qua kênh `file` (P04).
- Danh sách thư mục agent cho phép đọc, ghi khi truyền file (P04).
- Định nghĩa các `ActionRequest.action` cụ thể trong PROTOCOL.md trước khi dùng (P04).
- Trường `type` của problem đang là URN `urn:rdesk:problem:<code>`. Ví dụ trong openapi.yaml vẫn ghi
  `https://rdesk.dev/...`; nên sửa ví dụ cho khớp ở lần đổi contract tới (P05).
- Hằng số sinh ra cho `Health.status` tên là `api.Ok`/`api.Unavailable` (quá chung chung). Có thể thêm
  `x-enum-varnames` trong openapi để đổi tên (P05).

## Bảo mật

- Đếm số lần thất bại theo cặp (IP, tài khoản) để giảm nguy cơ bị DoS qua cơ chế khóa tài khoản (P06).
- Thêm cờ `--qr-invert` cho terminal nền sáng. QR hiện in khối sáng cho nền tối, theo kiểu `qrencode -t UTF8` (P06).
- Rate limit và khóa tài khoản chuyển sang Redis khi chạy nhiều process (P06).
- Thêm job dọn các phiên web đã hết hạn hoặc đã thu hồi (P06).

- ~~`device.revoked` không qua được process khác~~ — đã giải quyết ở P08 bằng Postgres `LISTEN/NOTIFY`.
- Thêm REST và UI quản lý enrollment token, duyệt và thu hồi thiết bị khi làm web (P07).
- Job dọn enrollment token đã hết hạn hoặc đã dùng hết, và dọn audit `token.rejected` cũ (P07).
- ~~`Device.presence` và `active_session` trả `unknown`~~ — đã nối với tracker và remote service ở P08. Với `--role=api` tách riêng, REST không thấy presence; cần kho presence dùng chung (Redis hoặc Postgres) khi tách role.
- Đếm xác thực agent thất bại theo `device_id`/IP và đưa vào metrics khi làm gateway (P07).

## Công cụ

- Cân nhắc nâng Node từ 24 lên 26 (LTS hiện hành) khi máy dev nâng (P03).
- Kiểm tra ranh giới module Go tự động, ví dụ bằng linter `depguard` (P03).
- Bỏ package `web/tools/codegen` (TypeScript 5) khi openapi-typescript hỗ trợ TypeScript 7 (P04).
- Thêm lệnh `server healthcheck` để compose và Docker kiểm tra sức khỏe container (image distroless
  không có curl) (P05).
- Image server đang 29,1 MB (sau P06), sát ngưỡng 30 MB. Cần theo dõi khi thêm module; nếu vượt thì thêm cờ
  build hoặc bỏ bớt tzdata (P05).
- `ActionAudit` của agent (hành động nhạy cảm trên Mac) hiện bị gateway bỏ qua, chưa ghi audit; làm khi có hành động ở P10+ (P08).
- Trạng thái phiên đang sống (`liveSession`) và presence nằm trong bộ nhớ một process; khi chạy nhiều gateway cần kho dùng chung và định tuyến theo thiết bị (P08).
- Chưa có REST liệt kê lịch sử phiên và UI audit (P08).
- Chưa có đếm xác thực agent thất bại theo `device_id`/IP vào metrics (P08, trùng mục P07 phía trên).
- fakeagent: kiểm thử qua TURN thật (relay) còn thủ công; `connection_type` hiện chỉ phân biệt UDP và TCP, chưa phân biệt TLS (P09).
- fakeagent: `ListDir` trả tối đa 500 mục, chưa phân trang; không có kiểm tra dung lượng (`no_space`) trước khi nhận upload (P09).
- `TestAdminResets` (P06) có lần chạy 10 giây rồi fail khi máy đang tải nặng (1 trong khoảng 30 lần chạy); cần tìm timeout gây ra (P09).
- Job CI `integration` chưa từng chạy trên GitHub; cần quan sát lần chạy đầu, nhất là `-race` với WebRTC (P09).

## Web

- Trạng thái phiên trên thẻ thiết bị (`pending` → `connecting` → `active`) chỉ lấy một lần bằng `GET /v1/sessions/{id}` khi phiên xuất hiện; server chưa đẩy thay đổi trạng thái phiên cho viewer không tham gia phiên. Cân nhắc thêm trường vào `DevicePresence` hoặc một message riêng (P11).
- Server không phân biệt "bị khóa" với "sai mật khẩu" (cố ý, docs/security/auth.md); màn đăng nhập chỉ hiện gợi ý về khóa sau 3 lần sai liên tiếp ở phía trình duyệt (P10).
- ~~Thêm bản dịch `en.ts`~~ — Đợt 3 chuyển toàn bộ chữ hiển thị sang tiếng Anh.
- Playwright chưa chạy trong CI: cần job dựng `task e2e:up` (Docker, Go, coturn) rồi `pnpm -C web e2e` (P10, P11).
- Kiểm tra Edge (`channel: msedge`) trên máy Windows thật; máy dev macOS không có Edge (P10).
- `.env.example` để `<password>` không có nháy trong `RDESK_DATABASE_URL`; copy nguyên làm `sh` hiểu sai (`. ./.env` lỗi ở `task e2e:up`, `task dev:server`). Nên đổi ví dụ hoặc đọc `.env` an toàn hơn trong script (P10).
- Xóa thiết bị đã thu hồi khỏi danh sách trên web; hiện chúng nằm lại ở trạng thái thu hồi (ADR-0016, Đợt 1).
- Trang `/admin` chưa phân trang và chưa tìm kiếm người dùng; đủ cho vài chục tài khoản (Đợt 1).
- Cho người dùng tự đặt lại TOTP và tạo lại mã khôi phục khi còn đăng nhập (hiện chỉ admin đặt lại được) (Đợt 1).
- e2e: `restoreBackgroundAgent` ở `afterAll` của `devices.e2e.ts` chạy cả khi `beforeAll` lỗi trước khi dừng agent nền, sinh agent trùng (Đợt 1).
- e2e: dữ liệu giữ giữa các lần chạy (`--keep-data`) làm danh sách thiết bị fakeagent cũ dài dần; cân nhắc thu hồi thiết bị cũ khi `e2e:up` (Đợt 1).

## App Mac

- Ký Developer ID, notarize và đóng gói DMG để người khác tải về; hiện chỉ tự build và ký Apple Development (Đợt 2, ADR-0017).
- Dùng data-protection keychain (cần entitlement `keychain-access-groups` và provisioning profile) thay cho login keychain (Đợt 2, ADR-0017).
- Gửi `SCREEN_LOCKED` và `SCREEN_UNLOCKED` (proto đã có) khi màn hình khoá hoặc mở khoá (Đợt 2).
- Test tự động cho `AgentController` của helper và cho giao diện; hiện mới kiểm bằng client XPC tạm và bằng tay (Đợt 2).
- Hiện thời gian còn lại của quyền truy cập và nhắc trước khi hết hạn (Đợt 2).
- Xác minh ADR-0014 trên máy thật: quyền TCC được gắn cho helper chạy bằng launchd, không phải cho app (Đợt 2).
- Clipboard chữ đã làm (sau khi sửa lỗi trễ). Còn lại: ảnh, `text/html`, và truyền file (Đợt 4).
- Chỉnh chất lượng khi chuyển động (mờ rồi mới nét): cần số Mbps, RTT và đường đi thật từ thanh công cụ trước khi đổi preset.
- Nhiều màn hình: chọn màn hình hoặc chuyển qua lại; Đợt 3 chỉ truyền màn hình chính (Đợt 3).
- ~~Kênh `cursor`~~ — đã làm: trình duyệt vẽ con trỏ từ hình của Mac. Còn lại: ảnh 2x cho màn hình độ phân giải cao, ẩn con trỏ khi Mac ẩn nó (sau khi sửa lỗi trễ).
- Mở khoá Mac từ xa ở Lock Screen: Đợt 3 chỉ đo và báo lại hành vi (Đợt 3).
- Gõ chuỗi (`TextInput`) và IME (tiếng Việt, tiếng Nhật...): hiện chỉ gửi phím theo `KeyboardEvent.code` (Đợt 3).
- Test tự động cho phần phiên của helper (`AgentController` + XPC) và cho chỉ báo trên menu bar (Đợt 3).
- `swift test` của một package có thể giữ danh sách file cũ của AgentCore sau khi thêm file mới; chạy
  `swift package clean --package-path <package>` nếu gặp "cannot find type" (Đợt 3).
- Bản ad hoc phải tắt library validation để nạp `WebRTC.framework` (`Config/AdHoc.entitlements`); kiểm lại khi ký Developer ID rằng không cần entitlement này (Đợt 3).
- Trang self learning: nội dung bài hiện do Claude viết, cần người đọc duyệt lại (nhất là chi tiết dễ thay đổi: giới hạn quảng cáo, Core Web Vitals, phiên bản GitHub Actions, OWASP Top 10); một số bài ngắn hơn 500 chữ; trang danh mục riêng; bản tiếng Việt nếu cần.
