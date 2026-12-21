# ADR-0016: Thời hạn token là thời hạn truy cập của Mac

- Trạng thái: Chấp nhận
- Ngày: 2026-12-21

## Bối cảnh

Người dùng tự tạo token trên web (`/tokens`) và chọn thời hạn: 1 giờ, 1 ngày, 7, 30, 90, 180 ngày, 1 năm hoặc vĩnh viễn.
Người dùng muốn thời hạn này là thời gian Mac được phép kết nối, không chỉ là thời gian còn được dùng token để đăng ký.

## Quyết định

- **Một token đăng ký đúng một Mac** (`max_uses = 1`).
- Khi enroll, `devices.access_expires_at` được chép từ `expires_at` của token. Token vĩnh viễn thì giá trị này là `NULL`.
- **Hết hạn:**
  - `Verify` (bước challenge) coi thiết bị quá hạn như đã bị thu hồi, nên lần kết nối sau bị đóng `4403`.
  - Gateway lưu thời hạn vào kết nối đang mở. Vòng quét định kỳ gửi `ServerFrame{Revoked}` rồi đóng `4403` ngay khi
    quá hạn, không chờ lần kết nối sau.
- **Thu hồi token:**
  - Mọi thiết bị đã đăng ký bằng token đó bị thu hồi luôn, kèm audit, sự kiện bus và `NOTIFY`.
  - Thu hồi lại một token đã thu hồi vẫn thành công.
  - Chỉ token không tồn tại mới trả `404`.
- Trạng thái token hiển thị trên web: `unused`, `active`, `expired` hoặc `revoked`, kèm Mac đã dùng token (nếu có).
- **Nhập token mới trên cùng một Mac thì tạo khóa mới và thiết bị mới**, không gắn lại vào thiết bị cũ.
  - Nếu cho phép gắn lại chỉ dựa vào public key, ai lấy được một token có thể chiếm thiết bị của người khác.
  - Thiết bị cũ vẫn nằm trong danh sách ở trạng thái thu hồi. Chức năng xóa thiết bị trên web đã ghi vào BACKLOG.

## Hệ quả

- App Mac (Đợt 2) phải xử lý `4403` và `Revoked`: dừng kết nối lại, xóa khóa và hỏi token mới.
- Đồng hồ của server quyết định thời điểm hết hạn. Độ trễ tối đa là một chu kỳ quét của gateway (vài giây).
- Lệnh CLI `admin token create` vẫn cho chọn `--max-uses` và `--ttl` như trước, nhưng **ý nghĩa của `--ttl` đã đổi**:
  thiết bị đăng ký bằng token CLI cũng chỉ được kết nối đến hết hạn của token đó.
  - Mặc định `--ttl 1h` nghĩa là Mac bị ngắt sau 1 giờ.
  - Muốn dùng lâu dài thì truyền `--ttl never` hoặc một thời hạn dài.
