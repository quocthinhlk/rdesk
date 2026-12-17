# P02: Kết quả capture và stream màn hình

**Trạng thái: pipeline chạy được và đã đo trên một máy. Chưa đo qua mạng thật.** Chưa có số liệu từ công ty, và chưa quan sát Lock Screen hay màn hình ngủ.

Cách chạy: [spikes/p02-media/README.md](../../spikes/p02-media/README.md). Quyết định: [ADR-0012](../adr/0012-libwebrtc-package.md).

## 1. Kết luận tạm thời

- ScreenCaptureKit, VideoToolbox và libwebrtc ghép với nhau chạy ổn ở 1080p60 và native 30 fps. Chữ hiển thị rõ trên Chrome.
- Trên một máy, p50 click-to-photon là 63 đến 113 ms. Qua mạng phải cộng thêm khoảng một RTT, nên mục tiêu 150 ms còn dư khoảng 35 đến 85 ms cho mạng.
- Phải bật playout delay bằng 0 ở bên gửi. Chỉ đặt `jitterBufferTarget = 0` là không đủ.
- App dùng khoảng 10 đến 14% của một nhân CPU và 50 MB RAM.

## 2. Điều kiện đo

- Ngày 2026-12-17 và 18. MacBook M4 16 GB, macOS 26.4.1, Xcode 26.4.1, WebRTC M159.
- Viewer là Chrome 159 headless **trên chính máy đó**, nên RTT khoảng 1 ms và không mất gói.
- Nội dung: cửa sổ 1150×740 điểm có chữ cuộn liên tục. Mỗi lượt lấy số liệu 15 giây và ping 30 lần.

Click-to-photon tính từ lúc gửi ping tới lúc trang đọc được ô hồng trong khung hình. Số này gồm cả thời gian lấy mẫu, nhưng không gồm độ trễ của chuột và màn hình vật lý.

## 3. Số đo trên một máy

### Bật playout delay 0 (mặc định của spike)

| Cấu hình | Kích thước | fps | Mbps | p50 | p95 | Nhận khung p50 | Encode |
|---|---|---|---|---|---|---|---|
| 1920@30 | 1920×1248 | 29,2 | 6,7 | **73 ms** | 109 ms | 51 ms | 15 ms |
| 1920@60 | 1920×1248 | 57,1 | 10,1 | **63 ms** | 76 ms | 44 ms | 15 ms |
| native@30 | 2940×1912 | 28,7 | 12,3 | **113 ms** | 220 ms | 92 ms | 23 ms |

"Nhận khung" là lúc trình duyệt nhận đủ gói của khung. Phần còn lại là decode, hiển thị và lấy mẫu.

### Tắt playout delay 0 (đối chứng)

| Cấu hình | p50 | p95 | Jitter buffer (so với khi bật) |
|---|---|---|---|
| 1920@30 | 201 ms | 234 ms | 108 ms (11 ms) |
| 1920@60 | 76 ms | 97 ms | 48 ms (0,4 ms) |
| native@30 | 184 ms | 211 ms | 61 ms (20 ms) |

### Theo đường truyền, 1920@30

| Đường | p50 | p95 |
|---|---|---|
| P2P, màn hình gần như tĩnh | 61 ms | 92 ms |
| TURN UDP (3 lượt) | 77 đến 86 ms | 113 đến 126 ms |
| TURN TCP (1 lượt) | 77 ms | 137 ms |

coturn chạy trên cùng máy, nên bảng này chỉ chứng minh đường relay hoạt động và tốn thêm ít thời gian xử lý.

### CPU và RAM

100% là một nhân. Số của app là trung bình 15 giây, các cột khác lấy bằng `top` một lần.

| Cấu hình | App: CPU | App: RAM | VTEncoderXPCService: CPU / RAM | WindowServer: CPU |
|---|---|---|---|---|
| 1920@30 | 10,1% | 49 MB | 2,3% / 66 MB | 41% |
| 1920@60 | 14,2% | 49 MB | 4,2% / 66 MB | 44% |
| native@30 | 11,1% | 50 MB | 1,9% / 138 MB | 37% |

WindowServer gồm cả việc vẽ cửa sổ chữ cuộn. Chưa đo mức nền, nên không thể quy phần này cho capture.

## 4. Số đo từ công ty

| Trình duyệt, đường truyền | Cấu hình | fps | Mbps | RTT | p50 | p95 |
|---|---|---|---|---|---|---|
| Chrome, P2P | 3 cấu hình | chưa đo | chưa đo | chưa đo | chưa đo | chưa đo |
| Chrome, TURN | 3 cấu hình | chưa đo | chưa đo | chưa đo | chưa đo | chưa đo |
| Edge, P2P | 3 cấu hình | chưa đo | chưa đo | chưa đo | chưa đo | chưa đo |
| Edge, TURN | 3 cấu hình | chưa đo | chưa đo | chưa đo | chưa đo | chưa đo |

Hình có mượt không: chưa xem.

## 5. Hành vi của macOS

| Tình huống | Kết quả |
|---|---|
| Khóa màn hình (Ctrl+Cmd+Q) | **Chưa quan sát** |
| Màn hình ngủ | **Chưa quan sát** |
| Trước khi cấp quyền | App không capture được. Quyền phải bật trong System Settings, sau đó mở lại app. |
| Rebuild với cùng identity | Quyền **còn nguyên** dù mã băm của app đã đổi. |
| macOS hỏi lại quyền định kỳ | Chưa thấy trong khoảng một giờ. Cần theo dõi nhiều tuần. |
| Chỉ báo của hệ thống | Có biểu tượng tím trên menu bar khi đang capture. |
| Màn hình tĩnh | ScreenCaptureKit ngừng gửi khung. Agent phải tự gửi lại khung cuối, nếu không viewer mới vào sẽ không thấy hình. |

Chữ ký gắn với tên trong chứng chỉ, không gắn với chính chứng chỉ. Vì vậy gia hạn chứng chỉ có thể không làm mất quyền, nhưng chưa thử.

## 6. Phát hiện kỹ thuật

1. **Level H.264.** Encoder factory của spike nâng level lên 5.2, vì level 3.1 thường gặp chỉ dành cho 720p30. Chrome decode được cả 2940×1912.
2. **"Native" lớn hơn tấm nền.** Máy này render ở 2940×1912 trong khi tấm nền là 2560×1664. Capture ở cỡ tấm nền có thể giảm tải mà ít mất nét.
3. **`expectedDisplayTime` không dùng được để đo** khi playout delay bằng 0: Chrome trả cả giá trị sớm hơn lúc gửi ping. Các số đo theo cách này đã bị loại.
4. **Encode native mất khoảng 23 đến 28 ms mỗi khung.** Mức này vượt 16,7 ms của 60 fps, nên native@60 cần được đo riêng trước khi hứa hẹn.
5. **Một lượt đo bị hỏng** do script điều khiển Chrome trả kết quả rỗng, chưa rõ nguyên nhân. Ba lượt chạy lại đều ổn.

## 7. Việc còn lại để đóng P02

1. Đo từ công ty theo README mục 3.
2. Quan sát Lock Screen và màn hình ngủ theo README mục 4.
3. Chốt ADR-0012.
