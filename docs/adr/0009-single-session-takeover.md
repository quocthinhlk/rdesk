# ADR-0009: Một phiên mỗi thiết bị, có takeover

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Hai người hoặc hai tab cùng điều khiển một Mac sẽ tranh chuột và phím. Ngược lại, một tab bị treo không được phép khóa máy vĩnh viễn.

## Quyết định

- Mỗi thiết bị có tối đa một phiên điều khiển. Server giữ khóa phiên.
- Muốn mở phiên mới khi đã có phiên khác thì phải takeover. Takeover yêu cầu nhập lại TOTP, và phiên cũ bị đóng với mã `4409`.
- Khi có phiên, Mac luôn hiện chỉ báo đang bị điều khiển và cho phép ngắt ngay tại máy.
- Mọi lần mở, takeover và ngắt phiên đều ghi vào `audit_logs`.

## Hệ quả

- Quyền sở hữu phiên được kiểm tra trên mọi message realtime, nên server phải giữ trạng thái phiên.
- Phiên mồ côi phải tự hết hạn khi mất heartbeat, nếu không sẽ buộc người dùng takeover không cần thiết.
- Muốn có chế độ chỉ xem cho nhiều người thì phải viết ADR mới.
