# devices

Thiết bị, enrollment, khóa P-256, presence.

Chia ba lớp: `handler/` (REST, WS), `service/` (nghiệp vụ, nơi duy nhất chứa quy tắc), `store/` (truy vấn sqlc). Module khác chỉ gọi vào `service`.

## Service (P07)

| Nhóm | Hàm | Ghi chú |
|---|---|---|
| Token | `CreateToken`, `ListTokens`, `RevokeToken` | Token chỉ trả một lần khi tạo; DB chỉ có SHA-256 |
| Enrollment | `PreviewEnrollment`, `Enroll` | Rate limit theo IP; `Enroll` là một transaction khóa dòng token |
| Xác thực agent | `IssueChallenge(deviceID)`, `Verify(deviceID, nonce, signature)` | Dùng bởi gateway ở P08 |
| Quản lý | `ListDevices`, `GetDevice`, `Rename`, `Approve`, `Revoke` | Mọi hàm nhận `orgID` |

`Revoke` publish `TopicDeviceRevoked` (`RevokedEvent`) lên Bus sau khi commit. `VerifySignature`, `SignedMessage` và
`ParsePublicKey` là hàm thuần, dùng chung với bộ vector `server/testdata/p256_vectors.json`.

Hai truy vấn không lọc theo `org_id`, có chủ đích: tra cứu token theo hash (người gọi giữ bí mật) và `GetDeviceForAuth`
(agent chỉ biết device_id). Cả hai trả về `org_id` để mọi bước sau dùng.
