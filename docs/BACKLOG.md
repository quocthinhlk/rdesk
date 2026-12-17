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

## Công cụ

- Cân nhắc nâng Node từ 24 lên 26 (LTS hiện hành) khi máy dev nâng (P03).
- Kiểm tra ranh giới module Go tự động, ví dụ bằng linter `depguard` (P03).
