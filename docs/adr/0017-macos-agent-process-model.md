# ADR-0017: Mô hình tiến trình của app Mac, XPC và nơi lưu khoá

- Trạng thái: Chấp nhận
- Ngày: 2026-12-22
- Thay một phần: [ADR-0013](0013-secure-enclave-keychain.md) (cách lưu khoá trong Keychain)

## Bối cảnh

Đợt 2 làm app Mac. Người dùng nhập token, Mac kết nối tới server, và người dùng chỉnh được vài cài đặt cơ bản. Người dùng
đã chọn:
- Địa chỉ server đặt sẵn lúc build và sửa được trong app.
- Tự build và ký bằng Apple Development, chưa phát hành bản notarize.
- Khi tắt "Tự khởi động cùng Mac", helper chỉ chạy khi app đang mở.
- Bản Debug được nối http/ws tới localhost để thử với stack dev.

## Quyết định

- **Helper là LaunchAgent chạy theo yêu cầu.**
  - `RDesk.app` đăng ký `RDeskSessionHelper` bằng `SMAppService.agent(plistName:)`. Plist nằm trong
    `Contents/Library/LaunchAgents` và chỉ khai báo `MachServices`, không có `RunAtLoad` hay `KeepAlive`.
    `KeepAlive.SuccessfulExit` ngầm bật `RunAtLoad` (`man launchd.plist`), nên sẽ làm helper chạy cả khi người dùng
    đã tắt tự khởi động.
  - launchd chạy helper khi app kết nối XPC lần đầu.
  - Khi app thoát (bằng menu, Cmd-Q, đăng xuất…), `applicationShouldTerminate` gọi `shutdown`. Helper thoát với mã 0
    và launchd không chạy lại.
  - "Tự khởi động cùng Mac" là `SMAppService.mainApp`: app mở khi đăng nhập và kéo helper chạy theo.
  - Bật mặc định ở lần chạy đầu.
- **Phân việc giữa helper và app.**
  - Helper giữ khoá thiết bị và kết nối WebSocket. Nó cũng xin và báo quyền TCC (ADR-0014), giữ Mac thức bằng
    IOPMAssertion, và theo dõi ngủ/thức bằng `IORegisterForSystemPower` (không cần AppKit).
  - App chỉ lo giao diện, cài đặt và thông báo.
- **XPC kiểm tra chữ ký của bên kia** bằng `NSXPCConnection.setCodeSigningRequirement`.
  - Hai bên phải cùng team: `anchor apple generic and identifier "…" and certificate leaf[subject.OU] = "TEAM"`.
  - Bản Debug ký ad hoc không có team, nên chỉ kiểm được identifier. Kiểm tra này yếu, vì ai cũng ký được code với
    identifier bất kỳ; chỉ chấp nhận cho máy dev.
  - Bản Release không có team thì từ chối mọi kết nối.
  - Token đi qua XPC và không bao giờ được ghi log.
- **Lưu khoá ở login keychain (file-based).**
  - Thử nghiệm ngày 2026-12-22 trên macOS 26.4, arm64, với binary command-line và với helper chạy bằng launchd,
    cả bản ký ad hoc lẫn Apple Development:
    - `SecureEnclave.P256` dùng được, không cần entitlement;
    - data-protection keychain trả `errSecMissingEntitlement` (-34018).
  - Vì vậy `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` của ADR-0013 không áp dụng được. Thứ được lưu là
    `dataRepresentation` của khoá Secure Enclave: một handle đã mã hóa, chỉ dùng được trên đúng Mac đó.
  - Khoá phần mềm dự phòng là bí mật thật. Nó chỉ được dùng khi Mac không có Secure Enclave.
- **Mỗi lần đăng ký sinh khoá mới** (ADR-0016).
  - Khi bị thu hồi (frame `Revoked` rồi 4403), helper xoá khoá và device_id, ghi lại `lastRevokedAt`, và app hỏi
    token mới.
  - Nếu chỉ nhận 4403 mà không có `Revoked`, thiết bị đang chờ admin duyệt: helper giữ khoá và thử lại sau 60 giây.
- **Địa chỉ server.**
  - Đặt lúc build bằng `RDESK_SERVER_URL` (khoá `RDeskServerURL` trong Info.plist), sửa được trong Cài đặt.
  - Đổi server khi đang đăng ký thì phải huỷ đăng ký trước.
  - Bản Release chỉ nhận `https`. Bản Debug nhận thêm `http` tới `localhost`, `127.0.0.1` và `::1`. Đây là ngoại lệ
    duy nhất của CLAUDE.md §7.1; quy tắc nằm trong `ServerEndpoint` và có test.
- **Yêu cầu phiên trước Đợt 3:**
  - Agent trả `SessionReject` với lý do `PERMISSIONS_MISSING` nếu thiếu quyền, nếu không thì `ERROR`.
  - App thông báo cho người dùng nếu cài đặt thông báo đang bật.
- **Trạng thái helper** (thiết bị, server, hạn truy cập, giữ thức) lưu ở
  `~/Library/Application Support/RDesk/helper-state.json`, với quyền `0600` (thư mục `0700`).

## Hệ quả

- Tắt "Tự khởi động" hoặc thoát RDesk thì Mac không điều khiển được cho đến khi mở lại app. Menu ghi rõ điều này.
- Mọi bản build dùng thật phải ký bằng cùng một identity:
  - quyền TCC (ADR-0014) và ACL của login keychain gắn với chữ ký code;
  - đổi chữ ký thì macOS có thể hỏi lại quyền truy cập Keychain.
- Phát hành cho người khác tải về cần Developer ID và notarize (BACKLOG).
- Dùng data-protection keychain cần entitlement và provisioning profile, và cũng nằm trong BACKLOG.
