# remote

Phiên điều khiển: tạo, khóa, takeover, credential TURN, vòng đời.

Chia ba lớp: `handler/` (REST), `service/` (nghiệp vụ), `store/` (truy vấn sqlc).

Trạng thái: `requested → connecting → active → ended`. Khóa phiên là unique index một phần
`remote_sessions_one_live_per_device_idx`; vi phạm (23505) trả 409 `session_active` kèm `holder`.
`end()` dùng `UPDATE … WHERE state <> 'ended'` để chỉ một bên thắng khi nhiều nguyên nhân kết thúc cùng lúc; audit ghi cùng transaction.
Credential TURN: `username = <hết hạn>:<session_id>`, `credential = base64(HMAC-SHA1(secret, username))` (ADR-0011).
Service báo cho gateway qua interface `Notifier` (không qua Bus vì Bus có thể mất tin).
