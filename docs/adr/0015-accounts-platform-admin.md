# ADR-0015: Tài khoản theo username, quản trị viên nền tảng và trang /admin

- Trạng thái: Chấp nhận
- Ngày: 2026-12-21
- Thay một phần: [ADR-0010](0010-cli-admin.md) (giờ đã có admin UI, CLI vẫn giữ nguyên)

## Bối cảnh

Người dùng muốn tạo tài khoản cho người khác qua giao diện web, không cần SSH vào VPS. Mỗi người tự quản lý token và
thiết bị của mình. Người quản trị chỉ quản lý tài khoản, không được thấy hay điều khiển máy của người khác.

## Quyết định

- **Đăng nhập bằng username**, email để tùy chọn. Username dài 2–64 ký tự, gồm `a–z 0–9 . _ -`, bắt đầu bằng chữ hoặc số
  và không phân biệt hoa thường (`citext`). Migration `0002` sinh username cho tài khoản cũ từ phần trước `@` của email.
- **Mỗi người dùng có một organization riêng**, đặt tên theo username. Mọi truy vấn nghiệp vụ vẫn lọc theo `org_id`,
  nên dữ liệu của người này không lộ sang người khác.
- **Quản trị viên nền tảng** (`users.is_platform_admin`) nằm trong organization `Administration`, không có thiết bị.
  - Admin chỉ gọi được các API `/v1/admin/*`, không gọi được `/v1/devices`, `/v1/tokens` hay viewer WebSocket
    (`Principal.MayUseDevices()` trả về false).
  - Người dùng thường thì không gọi được `/v1/admin/*` (`403 forbidden`).
  - Admin có thể: liệt kê, tạo và xóa người dùng, đặt lại mật khẩu, đặt lại TOTP, khóa và mở khóa.
  - Admin không tác động được lên một quản trị viên khác.
  - Khi xóa một người dùng, mọi thiết bị trong organization của người đó bị thu hồi trước, nên các Mac đang kết nối
    bị ngắt bằng mã `4403`.
- **Tài khoản admin mặc định:** khi khởi động mà chưa có admin nào, server tạo `admin` / `123456`, đánh dấu phải đổi
  mật khẩu và chưa có TOTP. Log chỉ ghi username, không ghi mật khẩu.
- **Lần đăng nhập đầu:**
  - Tài khoản chưa có TOTP thì phải quét mã QR (`/v1/auth/totp/setup`) rồi xác nhận bằng một mã, sau đó nhận
    10 mã khôi phục.
  - Mật khẩu do admin đặt (`must_change_password`) phải được đổi trước khi làm bất cứ việc gì khác.
  - Secret đang chờ xác nhận được lưu mã hóa (`totp_pending_enc`, AAD = user ID ‖ `totp-pending`).
- **Quên mật khẩu:** nhập username, một mã khôi phục và mật khẩu mới (`POST /v1/auth/recover`).
  - Mỗi mã chỉ dùng được một lần. Đặt lại thành công thì mọi phiên của tài khoản bị thu hồi.
  - Mã sai được tính vào bộ đếm khóa tài khoản, nên không dò được mã.

## Hệ quả

- CLAUDE.md §5 không còn đúng câu "đúng 1 organization và 1 user"; đã cập nhật.
- Các lệnh CLI dùng `--username` thay cho `--email`. `--org` nhận ID hoặc username của chủ organization.
- **Rủi ro đã chấp nhận:** mật khẩu mặc định `123456` yếu cho đến lần đăng nhập đầu. Hãy đăng nhập ngay sau khi triển khai.
  Trong khoảng đó, kẻ đoán được mật khẩu vẫn phải tự cài TOTP mới vào được, nên người chủ sẽ phát hiện vì không đăng
  nhập được nữa. Khi đó, chạy `server admin user reset-password --username admin` và
  `server admin user reset-totp --username admin` trên VPS.
- Trang `/admin` là một bề mặt tấn công mới. Nó được bảo vệ bằng mật khẩu, TOTP và kiểm tra quyền ở handler trước khi
  gọi vào service.
