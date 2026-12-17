# ADR-0005: WebRTC P2P hoặc TURN, file qua DataChannel

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Mac ở nhà và laptop ở công ty luôn ở hai mạng khác nhau, thường sau NAT, và laptop không được cài phần mềm. Trình duyệt chỉ có WebRTC để truyền media độ trễ thấp.

## Quyết định

- Agent tạo SDP offer: một video track sendonly và sáu DataChannel (`input-motion`, `input`, `cursor`, `clipboard`, `file`, `control`). Viewer trả answer.
- Signaling và ICE trickle đi qua gateway của server.
- ICE thử P2P trước; nếu không được thì đi qua coturn với credential HMAC ngắn hạn. Cách cấu hình TURN nằm ở [ADR-0011](0011-turn-transport.md).
- Clipboard và file đi qua DataChannel. Server không bao giờ nhận hay lưu nội dung đó.

## Hệ quả

- Server nhẹ vì không xử lý media; băng thông VPS chỉ tốn khi phải relay.
- DTLS-SRTP mã hóa từ đầu đến cuối với điều kiện server trung thực. Fingerprint DTLS đi qua server, nên server bị chiếm có thể đứng giữa. Rủi ro này được ghi nhận trong `docs/security/`.
- Truyền file lớn qua DataChannel phải tự chia khối và kiểm soát luồng.
- coturn phải chặn relay tới IP private và tới chính VPS để tránh SSRF.
