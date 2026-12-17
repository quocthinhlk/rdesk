# ADR-0004: Khóa thiết bị P-256 và challenge-response

- Trạng thái: Chấp nhận
- Ngày: 2026-12-18

## Bối cảnh

Agent luôn kết nối ra server và nhận lệnh điều khiển máy. Nếu ai đó giả được agent, họ có thể nhận lệnh hoặc chặn phiên. Một bí mật dùng chung lưu trên Mac thì có thể bị sao chép.

## Quyết định

- Khi đăng ký (enrollment), Mac tạo cặp khóa ECDSA P-256 trong Secure Enclave, dự phòng là Keychain. Server chỉ lưu public key.
- Enrollment dùng token dùng một lần, có hạn, server lưu dạng SHA-256.
- Mỗi lần kết nối WSS, server gửi nonce 32 byte. Agent ký `"rdesk-agent-auth-v1" || nonce || device_id` bằng ECDSA P-256 + SHA-256, chữ ký dạng DER.
- Thiết bị bị thu hồi nhận mã đóng `4403`.

## Hệ quả

- Private key không bao giờ rời khỏi Mac, nên lộ database không giả được agent.
- Chuỗi tiền tố có version cho phép đổi cách ký sau này mà không nhầm với chữ ký cũ.
- Cài lại macOS hoặc đổi máy là mất khóa, nên phải enroll lại.
- Chữ ký không gắn với địa chỉ server; việc chống giả server dựa hoàn toàn vào TLS. Đây là lý do agent không bao giờ được tắt kiểm tra TLS.
