# Cấu hình nguồn điện và xử lý SLEEP (Power & Sleep Configuration)

## Giới hạn và hành vi macOS

- macOS sẽ giữ trạng thái **SLEEP** cho đến khi agent kết nối lại khi thức — **không tự động thức** qua Internet khi Mac system sleep mà không có phần cứng bổ sung (Power Nap có thể nhưng tốn pin).
- Sau khi DataChannel đứt (theo `WILL_SLEEP` → disconnect), server giữ thiết bị ở trạng thái `SLEEP` tối đa **12 giờ** rồi mới chuyển sang `OFFLINE` (`SleepMax = 12h` trong `presence.go`).
- Khi Mac thức (didaWake), agent tự gửi `StateUpdate{DID_WAKE}` và WebSocket nối lại ngay lập tức — **không đợi backoff**.
- Trước khi thay đổi cấu hình `pmset`, hãy hiểu rằng: các thay đổi có thể cần **restart** phần helper/app mới đưa ra hiệu lực.

## Cấu hình khuyến nghị (`pmset -g custom`)

```
sudo pmset -c detach 0          # Khi tách nguồn: ngủ ngay (mặc định)
sudo pmset -c sleep 0           # Khi cắm sạc: Mac KHÔNG ngủ (khuyến nghị)
sudo pmset -b sleep 1           # Khi cắm pin: ngủ sau 1 phút (mặc định)
sudo pmset -b displaysleep 5    # Khi cắm pin: tắt màn hình sau 5 phút
```

### Khuyến nghị cho user RDesk:

> **Khi cắm sạc**: `sleep 0` (Mac không ngủ).
> **Màn hình được phép tắt** tự do (cách macOS mặc định).
> Không đổi cấu hình khi bật **FileVault** mà không cần restart Mac.

## Tích hợp RDesk

### macOS (Helper / Session)

- **NSWorkspace notifications**: Helper lắng nghe `willSleep`, `didWake`, `screensDidSleep`, `screensDidWake`, `sessionDidResignActive`, `sessionDidBecomeActive`.
  - `willSleep` → gửi `StateUpdate{WILL_SLEEP}` (trong vòng 1 giây) rồi đóng kết nối gọn gàng.
  - `didWake` → kết nối lại ngay lập tức (không đợi backoff).
- **launchd KeepAlive**: Plist `io.github.quocthinhlk.rdesk.sessionhelper` (mã sẵn) đã bật `KeepAlive`/`SMAppService`. Helper tự khởi động lại khi bị `kill -9`.
- **Tab "Nguồn điện"** trong Cài đặt macOS app:
  - Hiện `pmset -g custom` đầu ra.
  - Nút **Áp dụng**: chạy `pmset -c sleep 0` qua hộp thoại quyền admin (user xác nhận).
  - Nút **Hoàn tác**: hồi cấu hình cũ.
  - Ghi chú: không tự thay đổi mà không có xác nhận user. Ghi chú về gập nắp/pin/FileVault.

### Web / Server

- **Device card** hiển thị "Đang ngủ từ HH:mm" khi `presence.state === 'sleep'` và `presence.since` có sẵn (tính từ `formatClock`).
- **Presence Tracker**: `Since` field trên server lưu `t.clock.Now()` khi agent gửi `WILL_SLEEP` qua `Tracker.Gone(ctx, org, dev, true)`.
- **Server restart**: Session state khôi phục từ DB; media P2P không bị ngắt; nếu không khôi phục được → kết thúc với `SERVER_SHUTDOWN`, cho phép kết nối lại.
- **SLEEP banner**: Web `device-card.tsx` hiện diện "Mac đang ngủ" + SleepGuide.

### Soak test

- `scripts/soak`: chạy 20 fakeagent bật/tắt ngẫu nhiên trong 2 giờ; kiểm tra không rò goroutine/bộ nhớ và presence luôn đúng.
- [MAC] dùng thật 7 ngày, ghi nhật ký vào `docs/testing/soak-7d.md`.

## Ràng buộc kỹ thuật

- Không tự ý thay đổi cấu hình nguồn mà không có xác nhận của người dùng.
- Không dùng API macOS private.
- Tránh xung đột giữa `pmset -b sleep` (battery) và `pmset -c sleep` (AC).

## Kiểm chứng

- `pmset sleepnow` → web hiển thị SLEEP trong vòng 3 giây.
- Đánh thức Mac → ONLINE trong vòng 10 giây (agent tự gửi DID_WAKE).
- Restart server trong khi phiên đang chạy → video không bị ngắt (P2P) hoặc kết nối lại trong vòng 15 giây.
- Soak 2 giờ: số goroutine và bộ nhớ ổn định, không có presence sai.
- Nhật ký soak 7 ngày không có sự cố phải can thiệp tay (hoặc có issue đã được fix).