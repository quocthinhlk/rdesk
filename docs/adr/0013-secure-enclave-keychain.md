# ADR-0013: Khóa thiết bị P-256, Secure Enclave và Keychain

- Trạng thái: Chấp nhận
- Ngày: 2026-12-21

## Bối cảnh

Agent cần khóa P-256 dùng cho challenge-response xác thực agent (ADR-0004). Private key không bao giờ rời khỏi Mac; khóa lưu trong Secure Enclave, dự phòng là Keychain.

## Quyết định

- Tạo khóa `SecureEnclave.P256.Signing`, lưu `dataRepresentation` vào Keychain với `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`.
- Xuất public key dạng SPKI DER.
- Chuỗi ký theo CLAUDE.md §6 / PROTOCOL.md §2.2: `message = UTF-8("rdesk-agent-auth-v1") || nonce(32 byte) || UTF-8(device_id)`, chữ ký ECDSA P-256 + SHA-256, mã DER.

## Hệ quả

- Private key không rời khỏi Mac nên lộ database không giả được agent.
- Chuỗi tiền tố có version (`rdesk-agent-auth-v1`) cho phép đổi cách ký sau này mà không nhầm chữ ký cũ.
- Cài lại macOS hoặc đổi máy là mất khóa → phải enroll lại.
- Chữ ký không gắn địa chỉ server; chống giả server dựa hoàn toàn vào TLS → không bao giờ tắt kiểm tra TLS (CLAUDE.md §7.6).

## Xác minh

Secure Enclave có thể không khả dụng trong ngữ cảnh LaunchAgent (ví dụ sandbox/test đơn vị). Trong trường hợp đó, dùng P256 phần mềm lưu trong Keychain. Mọi thay đổi về khả năng Secure Enclave phải được ghi vào báo cáo kiểm chứng. Unit test xác minh vector hợp lệ/không hợp lệ trong `server/testdata/p256_vectors.json`.