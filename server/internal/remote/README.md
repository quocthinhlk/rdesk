# remote

Phiên điều khiển, khóa phiên, takeover, credential TURN.

Chia ba lớp: `handler/` (REST, WS), `service/` (nghiệp vụ, nơi duy nhất chứa quy tắc), `store/` (truy vấn sqlc). Module khác chỉ gọi vào `service`.
