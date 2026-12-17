# ADR-0012: Gói libwebrtc và preset video

- Trạng thái: **Nháp**. Gói đã chọn; preset chờ số đo từ mạng công ty và quan sát Lock Screen ([P02](../poc/P02-media.md)).
- Ngày: 2026-12-18

## Bối cảnh

Google không còn phát hành libwebrtc build sẵn cho Apple. Agent cần một xcframework có cả arm64 và x86_64, encoder H.264 qua VideoToolbox, cài được bằng SwiftPM.

## Quyết định

**Gói: `stasel/WebRTC`, ghim bản 159.0.0 (M159).**

| Tiêu chí | stasel/WebRTC 159.0.0 | livekit/webrtc-xcframework 150.7871.10 |
|---|---|---|
| Milestone | M159 | M150 |
| Mã nguồn | WebRTC gốc, không sửa | Bản fork của webrtc-sdk |
| arm64 và x86_64 | Có | Có |
| Kích thước tải | 46 MB | 687 MB |
| Encoder H.264 VideoToolbox | Có | Có |
| Low-latency rate control | Không | Có |
| License | BSD của WebRTC | BSD của WebRTC, repo đóng gói dùng MIT |

Lý do: mới hơn, không chứa thay đổi riêng, tải nhanh trong CI, và độ trễ đo được đã đủ thấp. Phương án dự phòng là LiveKit, nếu cần low-latency rate control.

**Preset ban đầu:**

| Preset | Cạnh dài nhất | fps | Bitrate tối đa |
|---|---|---|---|
| Mặc định | 1920 | 60 | 12 Mbps |
| Tiết kiệm | 1280 | 30 | 4 Mbps |
| Nét nhất | native | 30 | 15 Mbps |

**Cấu hình bắt buộc:** bên gửi đặt playout delay bằng 0; ưu tiên `maintainResolution`; dùng encoder factory riêng để nâng level H.264 lên 5.2; gửi lại khung cuối khi màn hình tĩnh.

## Hệ quả

- Mọi lời gọi WebRTC phải nằm trong package `Transport` và `Media`, để có thể đổi sang LiveKit (tiền tố `LKRTC`) mà không ảnh hưởng chỗ khác.
- Playout delay được bật bằng `RTCInitFieldTrialDictionary`, một API đã deprecated và chưa có bản thay thế cho Objective-C. Phải kiểm tra lại mỗi khi nâng version.
- Playout delay 0 có thể làm hình giật trên mạng có jitter; chỉ biết được khi đo từ công ty.
- Hành vi ở Lock Screen chưa được quan sát, nên chưa thiết kế phần mở khóa từ xa.
