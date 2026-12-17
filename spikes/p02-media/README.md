# Spike P02: capture và stream màn hình Mac

App `MediaProbe` capture màn hình chính, encode H.264 và stream tới trang `/viewer`. Đây là code thử nghiệm, không dùng cho production.
Kết quả ghi vào [docs/poc/P02-media.md](../../docs/poc/P02-media.md).

- App macOS: [mac/](mac/)
- Server và trang xem: [spikes/p01-network/nettest/](../p01-network/nettest/), chạy chung với spike P01

## 1. Server

Trên VPS, cập nhật code rồi chạy lại P01 (xem [README của P01](../p01-network/README.md)):

```sh
docker compose -f docker-compose.yml -f docker-compose.sni443.yml up -d --build
```

## 2. App trên Mac

```sh
cd spikes/p02-media/mac
cp Config.xcconfig.example Config.xcconfig   # điền Team ID
open MediaProbe.xcodeproj
```

- Team ID nằm ở trường Organizational Unit của chứng chỉ Apple Development trong Keychain Access. **Giữ nguyên một team**, vì đổi team là mất quyền ghi màn hình.
- `MediaProbe.xcodeproj` sinh từ `project.yml` bằng XcodeGen 2.49.1. Chỉ cần XcodeGen khi sửa `project.yml`.

Chạy app, bấm **Xin quyền**, bật quyền trong System Settings rồi mở lại app. Sau đó nhập `https://<DOMAIN>`, phòng `p02`, `SPIKE_KEY` và bấm **Bắt đầu**. Ô đen ở góc dưới bên trái dùng để đo độ trễ.

Trước khi rời nhà, tắt chế độ tự ngủ của máy (không phải của màn hình) và cắm sạc.

## 3. Đo từ công ty

Mở `https://<DOMAIN>/viewer` trên Chrome, rồi lặp lại trên Edge:

1. Nhập `SPIKE_KEY`, chọn **Tự chọn**, bấm **Kết nối**.
2. Cho màn hình Mac có chuyển động liên tục, ví dụ mở sẵn một video toàn màn hình từ nhà. Nếu màn hình tĩnh thì fps, bitrate và CPU đều thấp giả.
3. Bấm **Đo tự động các cấu hình** và giữ tab ở phía trước khoảng 2 phút.
4. Đổi đường truyền sang một TURN đã OK ở P01, kết nối lại và đo lần nữa. So dòng "Đường truyền" để chắc là đang đi qua relay.
5. Bấm **Copy báo cáo JSON** và chụp màn hình trang.

Credential TURN có hạn 10 phút và spike chưa gia hạn. Nếu phiên TURN dài hơn bị ngắt thì kết nối lại.

## 4. Quan sát Lock Screen và màn hình ngủ

Cần một người ở cạnh Mac, hoặc mở `/viewer` trên một máy khác đặt cạnh Mac. Mục JSON `events` tự ghi các mốc.

1. Nhấn Ctrl+Cmd+Q trên Mac. Ghi lại `/viewer` hiện gì: Lock Screen, màu đen, hay khung cuối đứng yên.
2. Đợi 1 phút rồi mở khóa. Hình có tự trở lại không?
3. Chạy `pmset displaysleepnow`, đợi 1 phút rồi đánh thức. Ghi lại như trên.
4. Xem `events`: `capture stopped` kèm mã lỗi, `no new screen frames`, `display sleep`.

App gửi lại khung cuối mỗi 0,5 giây khi không có khung mới. Vì vậy hãy xem dòng **Mac: capture**: 0 fps nghĩa là macOS không còn giao khung.

## 5. Dọn dẹp

Thoát app, rồi gỡ quyền của RDesk MediaProbe trong System Settings > Privacy & Security > Screen & System Audio Recording.
