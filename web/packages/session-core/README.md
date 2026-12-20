# @rdesk/session-core

Logic phiên điều khiển bằng TypeScript thuần. **Không được import React** ([ADR-0008](../../../docs/adr/0008-framework-free-session-core.md)); Biome chặn việc này.

- `ViewerConnection`: WebSocket `/v1/viewer/ws` với frame Protobuf nhị phân, nối lại theo backoff 0,5 → 8 giây có jitter,
  Ping mỗi 20 giây, `subscribeDevices()`, sự kiện có kiểu (`devicePresence`, `state`, `open`, `stopped`, …).
  P12 mở rộng lớp này cho signaling phiên (`send`/`dispatch` là `protected`).
