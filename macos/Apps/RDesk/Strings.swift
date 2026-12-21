import AgentCore
import Foundation

/// User-facing text of the Mac app, in Vietnamese like the web client.
enum Strings {
  static let appName = "RDesk"
  static let openWindow = "Mở RDesk…"
  static let settings = "Cài đặt…"
  static let quit = "Thoát RDesk"
  static let quitHint = "Thoát RDesk cũng ngắt điều khiển từ xa cho đến khi mở lại."
  static let notEnrolled = "Chưa đăng ký Mac này"
  static let helperStarting = "Đang khởi động dịch vụ RDesk…"
  static let cancel = "Huỷ"

  enum Status {
    static func text(_ status: ConnectionStatus) -> String {
      switch status {
      case .idle: return "Chưa kết nối"
      case .connecting: return "Đang kết nối…"
      case .online: return "Trực tuyến, sẵn sàng điều khiển"
      case .waiting(let retryAt, _): return "Mất kết nối, thử lại lúc \(time(retryAt))"
      case .awaitingApproval: return "Đang chờ quản trị viên duyệt thiết bị"
      case .asleep: return "Mac đang ngủ"
      case .revoked: return "Quyền truy cập đã bị thu hồi"
      case .replaced: return "Thiết bị này đang được dùng ở một bản RDesk khác"
      }
    }

    static func time(_ date: Date) -> String {
      date.formatted(date: .omitted, time: .standard)
    }
  }

  enum Enroll {
    static let title = "Đăng ký Mac này"
    static let intro =
      "Tạo token ở trang Token trên web RDesk, rồi dán vào đây. Mỗi token dùng cho một Mac; thời hạn của token là thời hạn Mac được điều khiển."
    static let server = "Máy chủ"
    static let changeServer = "Đổi máy chủ trong Cài đặt"
    static let token = "Token"
    static let tokenPlaceholder = "rdt_…"
    static let deviceName = "Tên Mac"
    static let check = "Kiểm tra token"
    static let confirmTitle = "Xác nhận đăng ký"
    static let organization = "Tổ chức"
    static let account = "Tài khoản"
    static let accessUntil = "Truy cập đến"
    static let forever = "Vĩnh viễn"
    static let confirm = "Đăng ký Mac này"
    static func revoked(at date: Date) -> String {
      "Quyền truy cập của Mac đã bị thu hồi hoặc hết hạn lúc \(date.formatted(date: .abbreviated, time: .shortened)). Hãy nhập token mới."
    }
  }

  enum Device {
    static let title = "Mac này"
    static let status = "Trạng thái"
    static let name = "Tên trên web"
    static let server = "Máy chủ"
    static let account = "Tài khoản"
    static let accessUntil = "Truy cập đến"
    static let key = "Khoá thiết bị"
    static let keyEnclave = "Secure Enclave"
    static let keySoftware = "Keychain (phần mềm)"
    static let pending = "Thiết bị đang chờ quản trị viên duyệt."
    static let reconnect = "Kết nối lại"
    static let unenroll = "Huỷ đăng ký Mac này…"
    static let unenrollTitle = "Huỷ đăng ký Mac này?"
    static let unenrollMessage =
      "Mac sẽ ngắt kết nối và xoá khoá thiết bị. Muốn dùng lại phải nhập token mới. Hãy thu hồi token cũ trên web."
    static let unenrollConfirm = "Huỷ đăng ký"
  }

  enum Permissions {
    static let title = "Quyền của macOS"
    static let intro =
      "Cần cho phiên điều khiển: ghi màn hình để thấy màn hình Mac, trợ năng để điều khiển chuột và phím."
    static let granted = "Đã cấp"
    static let missing = "Chưa cấp"
    static let request = "Yêu cầu quyền"
    static let openSettings = "Mở Cài đặt hệ thống"
    static func name(_ kind: PermissionKind) -> String {
      switch kind {
      case .screenRecording: return "Ghi màn hình"
      case .accessibility: return "Trợ năng"
      }
    }
    static func settingsURL(_ kind: PermissionKind) -> URL? {
      switch kind {
      case .screenRecording:
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
      case .accessibility:
        return URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
      }
    }
  }

  enum Background {
    static let requiresApproval =
      "macOS đang chặn dịch vụ nền của RDesk. Hãy bật RDesk trong Cài đặt hệ thống → Cài đặt chung → Mục đăng nhập."
    static let notFound = "Không tìm thấy dịch vụ nền trong gói app. Hãy cài lại RDesk."
    static let openLoginItems = "Mở Mục đăng nhập"
  }

  enum Settings {
    static let launchAtLogin = "Tự khởi động cùng Mac"
    static let launchAtLoginHint = "Khi tắt, Mac chỉ điều khiển được khi RDesk đang mở."
    static let openWindow = "Mở cửa sổ RDesk khi khởi động"
    static let keepAwake = "Giữ Mac không ngủ"
    static let keepAwakeHint = "Màn hình vẫn tắt và khoá bình thường. Gập nắp MacBook thì Mac vẫn ngủ."
    static let notify = "Thông báo khi có phiên điều khiển"
    static let server = "Địa chỉ máy chủ"
    static let save = "Lưu"
    static let changeServerTitle = "Đổi máy chủ?"
    static let changeServerMessage = "Mac đang đăng ký với máy chủ khác. Đổi máy chủ sẽ huỷ đăng ký Mac này."
    static let changeServerConfirm = "Đổi và huỷ đăng ký"
    static let saved = "Đã lưu."
  }

  enum Notify {
    static let sessionTitle = "Có yêu cầu điều khiển Mac này"
    static func sessionDeclined(_ viewer: String) -> String {
      let from = viewer.isEmpty ? "" : " từ \(viewer)"
      return "Yêu cầu\(from) đã bị từ chối: phiên bản RDesk này chưa hỗ trợ phiên điều khiển."
    }
    static let revokedTitle = "RDesk đã mất quyền truy cập"
    static let revokedBody = "Token của Mac này đã bị thu hồi hoặc hết hạn. Mở RDesk và nhập token mới."
  }

  enum Errors {
    static let serverURLInvalid = "Địa chỉ máy chủ không hợp lệ. Dùng dạng https://ten-may-chu."
    static let loginItem = "Không đổi được cài đặt khởi động cùng Mac."
  }

  static func message(for error: Error) -> String {
    guard let error = error as? HelperError else { return "Đã có lỗi. Hãy thử lại." }
    switch error.code {
    case .tokenInvalid: return "Token không hợp lệ, đã dùng, đã bị thu hồi hoặc đã hết hạn."
    case .rateLimited: return "Thử quá nhiều lần. Hãy đợi một phút rồi thử lại."
    case .serverURLInvalid: return Errors.serverURLInvalid
    case .network: return "Không kết nối được tới máy chủ. Kiểm tra Internet và địa chỉ máy chủ."
    case .server: return "Máy chủ đang gặp lỗi. Hãy thử lại sau."
    case .rejected: return "Máy chủ từ chối yêu cầu đăng ký."
    case .alreadyEnrolled: return "Mac này đã được đăng ký. Huỷ đăng ký trước khi nhập token mới."
    case .keyUnavailable: return "Không tạo được khoá thiết bị trong Keychain."
    case .notEnrolled: return "Mac này chưa được đăng ký."
    case .helperUnavailable: return "Không liên lạc được với dịch vụ nền của RDesk."
    case .internalError: return "Đã có lỗi. Hãy thử lại."
    }
  }
}
