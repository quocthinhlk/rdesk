# @rdesk/session-core

Logic phiên điều khiển bằng TypeScript thuần. **Không được import React** ([ADR-0008](../../../docs/adr/0008-framework-free-session-core.md)); Biome chặn việc này.

- `ViewerConnection`: WebSocket `/v1/viewer/ws` với frame Protobuf nhị phân, nối lại theo backoff 0,5 → 8 giây có jitter,
  Ping mỗi 20 giây, `subscribeDevices()`, sự kiện có kiểu (`devicePresence`, `state`, `open`, `stopped`, …).
  `joinSession()` gửi `SessionJoin` và tự gửi lại sau mỗi lần nối lại; `sendSignal()` chuyển tín hiệu WebRTC.
- `RemoteSession`: bên trả lời WebRTC của một phiên. Nhận offer của agent, trả answer, trao đổi ICE qua `ViewerConnection`,
  nhận video và 6 DataChannel. Mất kết nối quá 5 giây (hoặc `failed`) thì xin agent ICE restart. Gửi input
  (`sendInput`), chọn chất lượng (`setQuality`, gửi lại khi kênh `control` mở), phát sự kiện `state`, `stream`, `stats`,
  `agentStatus`, `ended`.
- `input.ts`: đổi toạ độ chuột sang khung video [0, 1] (có letterbox), bit modifier, đổi Ctrl ↔ Cmd, wheel sang pixel,
  `InputEncoder` đánh số `seq` riêng cho `input` và `input-motion`. Không gửi `KeyboardEvent.key`, chỉ gửi `code`.
