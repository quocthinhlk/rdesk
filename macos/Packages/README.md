# Packages

Mỗi package Swift là một thư mục con. `AgentCore` đã có; các package khác được thêm khi cần:

| Package | Vai trò |
|---|---|
| RDProto | Code sinh từ `proto/` |
| AgentCore | Logic agent, chỉ phụ thuộc protocol |
| Transport | WebSocket tới server, WebRTC |
| DeviceIdentity | Khóa P-256 trong Secure Enclave hoặc Keychain |
| Capture | ScreenCaptureKit |
| Media | Encode, video track |
| Input | CGEvent |
| Clipboard | NSPasteboard |
| Files | Truyền file, duyệt thư mục |
| Power | Ngủ, thức, Lock Screen |
| Actions | Hành động nhanh |
| RDTesting | Đồ giả dùng chung cho test |
