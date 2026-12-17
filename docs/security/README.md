# docs/security

Mô hình mối đe dọa và các rủi ro đã chấp nhận.

- [auth.md](auth.md): đăng nhập, TOTP, phiên web, khóa tài khoản.

## Rủi ro đã biết

- **Server bị chiếm có thể đứng giữa phiên WebRTC.** Fingerprint DTLS đi qua server, và web client cũng do server phục vụ. Phase 1 chấp nhận rủi ro này ([ADR-0005](../adr/0005-webrtc-p2p-turn.md)).
