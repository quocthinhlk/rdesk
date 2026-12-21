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

Nếu không có file này, bản build được ký ad hoc. Bản Debug mặc định trỏ tới `http://localhost:8080` (stack dev và e2e).

## 2. Build và chạy

```
task mac:build      # macos/build/Build/Products/Debug/RDesk.app
task mac:run        # build rồi mở app; biểu tượng hiện trên thanh menu
```

Muốn dùng lâu dài, hãy chép `RDesk.app` vào `/Applications` rồi mở từ đó. Khi mở lần đầu:

- macOS báo "Đã thêm mục nền" (Background Items Added). Nếu RDesk báo dịch vụ nền bị chặn, vào Cài đặt hệ thống
  → Cài đặt chung → Mục đăng nhập và bật RDesk.
- RDesk tự đăng ký khởi động cùng Mac. Có thể tắt trong Cài đặt của app.

## 3. Đăng ký Mac

1. Trên web RDesk, vào trang **Tokens**, tạo token và chọn thời hạn truy cập.
2. Mở cửa sổ RDesk, dán token, sửa tên Mac nếu cần, rồi bấm **Check token**.
3. Đối chiếu tổ chức, tài khoản (dạng `t***h`) và thời hạn, rồi bấm **Enroll this Mac**.
4. Trạng thái chuyển sang **Online**. Trên web, Mac xuất hiện ở trang **Devices**.

Trong mục **macOS permissions**, cấp quyền Screen Recording và Accessibility cho `RDeskSessionHelper`. Phiên điều khiển (Đợt 3)
cần cả hai quyền này.

Khi token hết hạn hoặc bị thu hồi trên web, Mac bị ngắt ngay. App xoá khoá thiết bị, báo cho người dùng và chờ token mới.

## 4. Cài đặt

| Cài đặt | Mặc định | Ý nghĩa |
|---|---|---|
| Launch at login | Bật | Mở RDesk, và cùng với nó là helper, khi đăng nhập. Tắt thì Mac chỉ điều khiển được khi RDesk đang mở. |
| Open the RDesk window at startup | Bật | Khi Mac chưa đăng ký, cửa sổ luôn mở. |
| Keep the Mac awake | Bật | Chặn ngủ khi rảnh. Màn hình vẫn tắt và khoá được; gập nắp MacBook thì Mac vẫn ngủ (xem [power.md](power.md)). |
| Notify me about remote sessions | Bật | Hiện thông báo khi có yêu cầu phiên. |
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
