# ADR-0014: Quyền TCC Screen Recording và Accessibility cho helper

- Trạng thái: **Nháp** (cần xác minh trên máy thật trước khi chốt)
- Ngày: 2026-12-21

## Bối cảnh

Agent cần quyền Screen Recording (capture màn hình) và Accessibility (điều khiển chuột/phím). macOS gán quyền TCC theo bundle identifier của tiến trình yêu cầu.

## Quyết định

- `RDeskSessionHelper` là bên yêu cầu quyền vì nó thực hiện capture và input. XPC từ UI app tới helper sẽ ủy quyền yêu cầu quyền.
- UI app (`RDesk.app`) hướng người dùng tới đúng mục System Settings: Privacy & Security → Screen Recording và Accessibility.
- Onboarding bước 3 hiển thị trạng thái quyền realtime và nút mở đúng mục System Settings (`x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture`).
- Quyền Screen Recording gắn với chữ ký code identity cố định, nên mọi bản build dùng thật phải ký bằng một identity cố định (ADR-0003 hệ quả).

## Hệ quả

- Rebuild với cùng identity giữ quyền còn nguyên dù mã băm app đã đổi (P02-media §5).
- macOS hỏi lại quyền định kỳ — chưa thấy trong một giờ; cần theo dõi nhiều tuần.
- Trước khi cấp quyền app không capture được; quyền phải bật trong System Settings, sau đó mở lại app.

## Việc cần xác minh (⚠)

Cách macOS gán quyền TCC cho helper trong ngữ cảnh LaunchAgent: bundle identifier của helper là `io.github.quocthinhlk.rdesk.sessionhelper`; cần kiểm chứng trên máy thật rằng quyền được gắn cho helper (không phải app UI) và ghi lại kết quả vào ADR này trước khi chốt.