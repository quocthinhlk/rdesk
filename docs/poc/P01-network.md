# P01: Kết quả kiểm tra đường mạng

**Trạng thái: chờ đo trên mạng thật.** Công cụ đã chạy đúng ở local. Chưa có số liệu từ mạng công ty hay mạng nhà, nên chưa có kết luận về transport.

Công cụ và cách chạy: [spikes/p01-network/README.md](../../spikes/p01-network/README.md).

## 1. Ma trận kết quả

Mỗi ô ghi OK/FAIL và thời gian có candidate (`firstMatchMs`).

| Phép thử | CÔNG TY Chrome | CÔNG TY Edge | MAC ở nhà |
|---|---|---|---|
| (a) STUN UDP 3478 | chưa đo | chưa đo | chưa đo |
| (b) TURN UDP 3478 | chưa đo | chưa đo | chưa đo |
| (c) TURN TCP 3478 | chưa đo | chưa đo | chưa đo |
| (d) TURNS TLS 5349 | chưa đo | chưa đo | chưa đo |
| (e) TURNS TLS 443 | chưa đo | chưa đo | chưa đo |
| RTT WSS min / p50 / p95 (ms) | chưa đo | chưa đo | chưa đo |
| Cert của trang do ai cấp | chưa đo | chưa đo | chưa đo |

JSON gốc: dán vào Phụ lục.

## 2. Cách rút ra kết luận

Quy tắc được đặt trước khi đo. Xét kết quả ở công ty, lấy trình duyệt kém hơn:

| Kết quả ở công ty | Kết luận cho Phase 1 |
|---|---|
| (b) OK | TURN UDP là đường chính. Vẫn giữ một đường TCP/TLS dự phòng. |
| (b) FAIL, (c) hoặc (d) OK | Dùng đường OK đó. Chưa cần cổng 443, nhưng phải chấp nhận độ trễ của TCP. |
| Chỉ (e) OK | **Bắt buộc** TURN trên 443, theo [ADR-0011](../adr/0011-turn-transport.md). |
| (b) đến (e) đều FAIL, WSS OK | WebRTC không đi được. Dừng lại và xem lại kiến trúc trước P02. |
| WSS FAIL | Trình duyệt không tới được server. Thiết kế hiện tại không dùng được ở mạng này. |

Ở Mac, (b) cần OK. Nếu FAIL, kiểm tra firewall của VPS trước, rồi mới nghi ngờ mạng nhà.

## 3. Đã xác minh ở local

Chạy ngày 2026-12-17 với coturn 4.19.2 và Caddy 2.11.9 trên OrbStack, dùng Chrome 159 headless và CA nội bộ của Caddy (bỏ qua lỗi cert). Kết quả này chứng minh công cụ chạy đúng, **không** nói gì về mạng thật.

- (a) đến (e) đều OK. Khi tắt coturn, (a) đến (d) đều FAIL; (e) không chạy ở lượt đó.
- Chrome có gửi SNI khi kết nối TURNS, và nginx định tuyến đúng tới coturn.
- coturn từ chối peer thuộc 10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 100.64/10 và IP của chính nó. Peer đối chứng được phép.

## 4. Bài học cho cấu hình coturn thật

1. **Cố định `relay-ip` và `listening-ip`.** Với host network, coturn tự lấy cả IP bridge của Docker làm địa chỉ relay.
2. **Không dùng `denied-peer-ip=::-ffff:...:ffff`.** coturn 4.19.2 áp dải này cho cả IPv4. Trình duyệt vẫn nhận candidate `relay`, nhưng không có dữ liệu nào đi qua.
3. **`user-quota` tính theo phần sau timestamp của username.** Phase 1 nên đặt phần này theo phiên, nếu không mọi phiên dùng chung một quota.
4. **Chặn IP của VPS cũng chặn cặp relay với relay.** Nếu cả hai đầu đều chỉ có candidate relay trên cùng coturn, chúng không nối được với nhau. Điều này không ảnh hưởng khi Mac gửi được UDP ra ngoài. Nếu (b) ở Mac FAIL thì phải xem lại.
5. **coturn cần được khởi động lại khi cert gia hạn.**

## 5. Giới hạn của phép đo

- Chỉ thử cấp phát TURN, chưa truyền media.
- Kết quả ứng với một thời điểm và một vị trí. Wi-Fi, mạng dây và VPN của công ty có thể khác nhau.

## Phụ lục: JSON gốc

Chưa có.
