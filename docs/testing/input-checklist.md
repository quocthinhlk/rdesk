# Input Kiểm thử thủ công

Danh sách kiểm tra Package Input theo CLAUDE.md §11 & §8. Đánh dấu xong từng mục sau khi chạy trên Mac của công ty (TIÊU CHÍ NGHIỆM THU).

## 1. Quyền & AgentStatus

- [ ] Bật quyền Accessibility cho RDesk.app → nhập input bình thường.
- [ ] Tắt quyền Accessibility → AgentStatus.permissions_missing = true, bỏ qua mọi input.
- [ ] IsSecureEventInputEnabled được ghi vào AgentStatus.secure_input; nếu secure input có ảnh hưởng đến input thì ghi nhận lại (không log ký tự).

## 2. Chuột

- [ ] Di chuyển con trỏ không bị "kẹt", không bỏ frame (channel input-motion unordered, bỏ PointerMove seq cũ hơn).
- [ ] Chuột trái: click, double-click (kCGMouseEventClickState = click_count được gán đúng), kéo-thả file.
- [ ] Chuột phải: mở menu ngữ cảnh (right-click).
- [ ] Chuột giữa, back, forward được gửi/post đúng.
- [ ] Khi giữ nút: di chuyển tạo *MouseDragged; khi nhả: back về mouseMoved.
- [ ] Kéo-thả file giữa hai thư mục trong Finder.

## 3. Scroll

- [ ] Scroll mượt đúng hướng: trình duyệt dy > 0 (cuộn xuống) → wheel1 âm.
- [ ] Scroll theo 2 trục (dọc + ngang), đơn vị pixel.
- [ ] Safari và Chrome trên Mac: scroll mượt đúng hướng, không đảo chiều.

## 4. Bàn phím

- [ ] Gõ tiếng Việt Telex (máy Mac) trong TextEdit: văn bản dài không kẹt phím.
- [ ] Gõ tiếng Việt Unikey/EVKey trên Windows (qua TextInput), không kẹt phím.
- [ ] Chữ, số, dấu, F1–F20, mũi tên, cụm điều hướng, numpad, modifier trái/phải, ISO (IntlBackslash), JIS cơ bản.
- [ ] Modifier trạng thái được theo dõi → CGEventFlags đúng cho mọi sự kiện.
- [ ] Phím repeat từ trình duyệt được chuyển tiếp (ví dụ giữ phím in liên tục).

## 5. TextInput (gõ chuỗi văn bản / IME Windows)

- [ ] Gõ chuỗi văn bản dài → chia đoạn ≤ 20 đơn vị UTF-16, keyDown + keyUp, virtual key 0.
- [ ] Không kẹt phím sau khi gõ chuỗi dài.

## 6. ReleaseAll

- [ ] Phiên kết thúc → nhả mọi phím và nút đang giữ (Alt+Tab sang Windows rồi quay lại → không modifier bị kẹt).
- [ ] Channel input đóng → gọi ReleaseAll tự động.

## 7. SpecialAction

- [ ] LOCK_SCREEN = Ctrl+Cmd+Q.
- [ ] MISSION_CONTROL = Ctrl+↑.
- [ ] APP_SWITCHER = giữ Cmd + Tab.
- [ ] SPOTLIGHT = Cmd+Space.
- [ ] FORCE_QUIT = Cmd+Opt+Esc.
- [ ] SHOW_DESKTOP = F11 hoặc Cmd+F3.

## 8. Phím tắt

- [ ] Cmd+C / Cmd+V (khi bật hoán đổi: Ctrl+C / Ctrl+V).
- [ ] Cmd+Tab, Cmd+Space, Option + chữ đặc biệt.

## 9. Tốc độ (Metric nội bộ)

- [ ] Thời gian nhận message → post event: p99 < 2 ms (chỉ log tổng hợp, không log nội dung).

## 10. Ghi chú / Backlog

- [ ] Phím media (âm lượng, độ sáng) → BACKLOG (ngoài phạm vi P15).
- [ ] Lock Screen (P23) đã xử lý qua SPECIAL ACTION.
