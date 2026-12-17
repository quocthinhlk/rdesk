# ADR-0011: Cấu hình TURN

- Trạng thái: **Nháp**. Chờ số đo từ mạng công ty ([P01](../poc/P01-network.md)).
- Ngày: 2026-12-18

## Bối cảnh

Mạng công ty có thể chặn UDP và mọi cổng ngoài 443. Khi đó chỉ TURN qua TLS ở 443 có cơ hội đi được, nhưng cổng này đang do Caddy dùng. Spike P01 đã dựng công cụ đo nhưng chưa có số liệu thật.

## Quyết định

1. Luôn bật STUN/TURN ở 3478 (UDP và TCP) và TURNS ở 5349. Trình duyệt nhận cả danh sách và ICE tự chọn.
2. Credential theo chuẩn TURN REST: HMAC-SHA1 với secret dùng chung, hạn ngắn. Phần sau timestamp của username đặt theo phiên để `user-quota` có tác dụng.
3. coturn cố định `listening-ip` và `relay-ip`, chặn peer thuộc IP private, loopback, link-local, CGNAT và chính VPS.
4. **Chỉ khi P01 cho thấy cần 443:** định tuyến theo SNI trên một IP. nginx `stream` với `ssl_preread` nhận cổng 443, chuyển tên miền TURN tới coturn:5349, phần còn lại tới Caddy.

Các phương án cho 443:

| Phương án | Ưu điểm | Nhược điểm |
|---|---|---|
| Định tuyến SNI bằng nginx (đề xuất) | Không tốn thêm IP. TLS không bị giải mã ở giữa. Đã thử ở local: Chrome có gửi SNI. | Thêm một thành phần trước mọi request. Caddy không thấy IP client nếu chưa bật PROXY protocol. |
| IP thứ hai cho coturn | Đơn giản, hai dịch vụ tách biệt. | Tốn thêm tiền, phụ thuộc nhà cung cấp VPS. |
| Không hỗ trợ 443 | Ít thành phần nhất. | Không dùng được nếu công ty chỉ mở 443. |

## Hệ quả

- Chặn IP của VPS cũng chặn cặp relay với relay. Điều này chấp nhận được khi Mac gửi được UDP ra ngoài.
- coturn 4.19.2 áp dải `::-ffff:...` cho cả IPv4, nên không được dùng dải đó để chặn IPv6.
- coturn không tự nạp cert khi Caddy gia hạn; cần cơ chế khởi động lại.
- Nếu chọn SNI: nginx trở thành điểm lỗi chung của web và TURN 443, và phải bổ sung nginx vào CLAUDE.md §3.
- Điều kiện chuyển sang "Chấp nhận": ma trận P01 điền đủ và kết luận theo quy tắc ở mục 2 của báo cáo.
