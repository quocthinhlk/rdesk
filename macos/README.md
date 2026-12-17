# macos

Agent macOS: `RDesk.app` (menu bar) và `RDeskSessionHelper` (sau này chạy dưới dạng LaunchAgent).

```sh
task mac:gen     # sinh RDesk.xcodeproj từ project.yml (file này không commit)
task mac:build   # build Debug vào macos/build
task mac:test    # swift test cho các package
task mac:run     # build rồi mở app, icon xuất hiện trên menu bar
```

Không có `Config/Signing.local.xcconfig` thì app được ký ad hoc. Dùng hằng ngày thì nên ký bằng một identity cố định để macOS giữ quyền giữa các lần build:

```sh
cp Config/Signing.local.xcconfig.example Config/Signing.local.xcconfig   # điền Team ID
```

Mã định danh bundle lấy từ `RDESK_BUNDLE_ID_PREFIX` trong [Config/Base.xcconfig](Config/Base.xcconfig). Hãy chốt giá trị này trước khi xin quyền thật, vì đổi về sau là mất quyền đã cấp.
