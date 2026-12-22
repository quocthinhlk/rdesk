# App Mac: build, cài và đăng ký

Tài liệu cho người tự build RDesk.app (Đợt 2, [ADR-0017](../adr/0017-macos-agent-process-model.md)). Chưa có bản
notarize để tải về.

## 1. Cấu hình build

Sao chép `macos/Config/Signing.local.xcconfig.example` thành `macos/Config/Signing.local.xcconfig`. File này không được
commit. Sau đó điền các giá trị:

```
DEVELOPMENT_TEAM = <team ID của chứng chỉ Apple Development>
CODE_SIGN_IDENTITY = Apple Development
CODE_SIGN_STYLE = Automatic
RDESK_SERVER_URL = https:/$()/rdesk.example.com
```

`//` mở đầu chú thích trong xcconfig, nên phải viết `https:/$()/…`. Luôn ký bằng cùng một identity: quyền Ghi màn hình,
Trợ năng và quyền đọc khoá trong Keychain đều gắn với chữ ký này.

Nếu không có file này, bản build được ký ad hoc. Bản Release mặc định trỏ tới `https://hollytrang.tech`
(`macos/Config/Base.xcconfig`), bản Debug trỏ tới `http://localhost:8080` (stack dev và e2e).

Bản ký ad hoc không có Team ID. Hardened runtime khi đó chặn nạp `WebRTC.framework` ("different Team IDs") và app
crash ngay lúc mở. Vì vậy riêng bản ad hoc được thêm entitlement `com.apple.security.cs.disable-library-validation`
(`Config/AdHoc.entitlements`). Khi đặt `DEVELOPMENT_TEAM`, entitlement này tự bỏ đi.

Với bản ký ad hoc, mỗi lần build lại là một chữ ký mới. macOS coi đó là app khác nên quyền Screen Recording và
Accessibility mất hiệu lực, dù tên helper vẫn còn bật trong Cài đặt hệ thống. Khi đó, gỡ `RDeskSessionHelper` khỏi
hai danh sách (nút −) rồi cấp lại. Ký bằng Apple Development thì không gặp chuyện này.

## 2. Build và chạy

```
task mac:build      # macos/build/Build/Products/Debug/RDesk.app
task mac:run        # build rồi mở app; biểu tượng hiện trên thanh menu
task mac:dmg        # bản Release universal, build sạch: macos/build/RDesk-<version>.dmg
```

DMG chưa notarize. Trên máy khác, lần đầu mở sẽ bị Gatekeeper chặn: chuột phải vào RDesk → **Open**, hoặc vào
Cài đặt hệ thống → Quyền riêng tư & Bảo mật → **Open Anyway**.

Muốn dùng lâu dài, hãy chép `RDesk.app` vào `/Applications` rồi mở từ đó. Khi mở lần đầu:

- macOS báo "Đã thêm mục nền" (Background Items Added). Nếu RDesk báo dịch vụ nền bị chặn, vào Cài đặt hệ thống
  → Cài đặt chung → Mục đăng nhập và bật RDesk.
- RDesk tự đăng ký khởi động cùng Mac. Có thể tắt trong Cài đặt của app.

## 3. Đăng ký Mac

1. Trên web RDesk, vào trang **Tokens**, tạo token và chọn thời hạn truy cập.
2. Mở cửa sổ RDesk, dán token, sửa tên Mac nếu cần, rồi bấm **Check token**.
3. Đối chiếu tổ chức, tài khoản (dạng `t***h`) và thời hạn, rồi bấm **Enroll this Mac**.
4. Trạng thái chuyển sang **Online**. Trên web, Mac xuất hiện ở trang **Devices**.

Trong mục **macOS permissions**, cấp quyền Screen Recording và Accessibility cho `RDeskSessionHelper`. Phiên điều khiển
cần cả hai quyền này. Thiếu quyền nào thì Mac từ chối phiên (`PERMISSIONS_MISSING`), web báo lỗi và Mac hiện thông báo.

## 3a. Khi đang bị điều khiển

- Biểu tượng RDesk trên thanh menu chuyển sang chấm đỏ.
- Menu và cửa sổ RDesk hiện "Being controlled from <trình duyệt>", thời điểm bắt đầu, kết nối trực tiếp hay qua relay.
- Bấm **Disconnect** để ngắt ngay. Web nhận lý do "ended on the Mac".
- Nếu bật thông báo, Mac báo khi phiên bắt đầu và khi phiên kết thúc (trừ khi bạn tự ngắt).
- Chỉ màn hình chính được truyền đi. Con trỏ do trình duyệt vẽ từ hình con trỏ của Mac, nên di chuột không bị trễ.
- Copy/paste chữ hai chiều, tự động: copy trên Mac thì chữ vào clipboard của máy đang điều khiển (khi tab RDesk đang
  focus); bấm Ctrl+V trong tab RDesk thì clipboard của máy đó sang Mac rồi mới dán. Nội dung do trình quản lý mật khẩu
  đánh dấu nhạy cảm không bao giờ được gửi đi. Ảnh và file chưa hỗ trợ.
- Thanh công cụ trên web hiện đường đi (Direct / Relay), độ trễ vòng mạng (ms) và tốc độ video (Mbps). Relay nghĩa là
  video đi vòng qua server; độ trễ cao chủ yếu đến từ đây.

Khi token hết hạn hoặc bị thu hồi trên web, Mac bị ngắt ngay. App xoá khoá thiết bị, báo cho người dùng và chờ token mới.

## 4. Cài đặt

| Cài đặt | Mặc định | Ý nghĩa |
|---|---|---|
| Launch at login | Bật | Mở RDesk, và cùng với nó là helper, khi đăng nhập. Tắt thì Mac chỉ điều khiển được khi RDesk đang mở. |
| Open the RDesk window at startup | Bật | Khi Mac chưa đăng ký, cửa sổ luôn mở. |
| Keep the Mac awake | Bật | Chặn ngủ khi rảnh. Màn hình vẫn tắt và khoá được; gập nắp MacBook thì Mac vẫn ngủ (xem [power.md](power.md)). |
| Notify me about remote sessions | Bật | Thông báo khi phiên bắt đầu, khi phiên kết thúc và khi yêu cầu bị từ chối vì thiếu quyền. Chỉ báo đỏ trên thanh menu thì luôn hiện. |
| Server address | `RDESK_SERVER_URL` | Bản Release chỉ nhận `https`. Đổi máy chủ khi đang đăng ký thì phải huỷ đăng ký. |

Thoát RDesk cũng dừng helper.

## 5. Chẩn đoán

```
launchctl print gui/$(id -u)/io.github.quocthinhlk.rdesk.sessionhelper | grep -E 'state|pid'
/usr/bin/log show --last 10m --info --predicate 'subsystem == "io.github.quocthinhlk.rdesk"'
```

Trong zsh, `log` là lệnh có sẵn của shell, nên phải gọi `/usr/bin/log`. Log không bao giờ chứa token, nonce hay chữ ký.

Trạng thái helper nằm ở `~/Library/Application Support/RDesk/helper-state.json`. Khoá nằm trong login keychain, mục
"RDesk device key".

Có thể thử agent Swift với server thật mà không cần giao diện:

```
task e2e:up
RDESK_LIVE_SERVER=http://localhost:8080 swift test --package-path macos/Packages/Transport
```
