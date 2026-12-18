# testdata

Dữ liệu mẫu cho test.

## p256_vectors.json

Vector kiểm thử xác thực thiết bị, **dùng chung giữa các ngôn ngữ**: Go kiểm tra ở
`internal/devices/service/vectors_test.go`, Swift sẽ dùng lại ở P14 (CryptoKit `P256.Signing`).

- `signature_vectors`: mỗi vector có khóa công khai SPKI (base64), nonce, device_id, `message_hex` (đúng chuỗi byte được
  ký hoặc cần kiểm tra) và chữ ký DER (base64). Bên kiểm tra phải trả `valid` cho từng vector: SHA-256 của `message_hex`,
  xác minh chữ ký DER dưới khóa đó. Có 3 vector hợp lệ và các vector sai (lật bit, DER cắt cụt hoặc thừa byte, r‖s thô,
  sai nonce, sai device_id, sai tiền tố, thiếu tiền tố, device_id viết hoa, sai khóa).
- `public_key_vectors`: khóa mà server phải nhận (`valid: true`) hoặc từ chối (P-384, RSA, điểm thô không có vỏ SPKI, SPKI cắt cụt
  hoặc thừa byte, rỗng).

Chuỗi được ký: `UTF-8("rdesk-agent-auth-v1") ‖ nonce (32 byte) ‖ UTF-8(device_id)`, trong đó device_id là UUID chữ thường có gạch nối.

Sinh lại (chỉ khi đổi cách ký; phải sửa Swift cho khớp):

```
go test ./internal/devices/service -run TestP256Vectors -update-vectors
```
