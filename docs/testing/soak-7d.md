# Soak 7 ngày (thực tế trên Mac)

> Mục tiêu: chạy thật trên máy Mac của công ty, ghi lại số lần reconnect, phiên lỗi, sự cố.
> Mỗi danh sách kiểm tra gợi ý chạy bằng Playwright + DevTools (lưới chậm/mất gói).

## Ngày 1 (Ngày chạy)

- [ ] 00:00 start macOS Mac thật, app RDesk cài.
- [ ] check presence: tất cả thiết bị ONLINE đúng trong vòng 10 giây.
- [ ] check web: device cards hiển thị ONLINE đúng.
- [ ] check /debug/status trên agent: AgentStatus trạng thái ACTIVE đúng.

## Ngày 2..7 (tần suất)

Ghi vào mỗi ngày:

| Thời điểm | Sự kiện | Kết quả |
|-----------|---------|---------|
| reconnect | số lần (đếm từ server logs / PresenceEvent) | … |
| phiên lỗi | số session kết thúc do error/timeout | … |
| sự cố (số, mô tả) | … |

Các kiểm tra tự động mỗi giờ:

- [ ] goroutine count (qua `ps -o pid,etime,time,cmd` hoặc metrics) ổn định (không tăng).
- [ ] bộ nhớ RSS ổn định (không tăng vượt 50 MB).
- [ ] presence luôn đúng: không có thiết bị ONLINE khi agent đã SLEEP/OFFLINE.
- [ ] web: SLEEP banner đúng khi Mac ngủ; ONLINE đúng khi thức.
- [ ] DevTools: lưới chậm (throttling 3G) → popover chất lượng chuyển fair/poor, không crash.

## Kết quả cuối

(Điền sau khi chạy 7 ngày. Mỗi ngày: số lần reconnect, số phiên lỗi, các sự cố.)