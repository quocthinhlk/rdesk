import AgentCore
import AppKit
import SwiftUI

// MARK: - Status presentation

struct StatusLook {
  let text: String
  let symbol: String
  let color: Color

  init(state: HelperState?, helperAvailable: Bool) {
    guard helperAvailable, let state else {
      self.init(Strings.helperStarting, "hourglass", .secondary)
      return
    }
    guard state.enrollment != nil else {
      self.init(Strings.notEnrolled, "display.trianglebadge.exclamationmark", .orange)
      return
    }
    let text = Strings.Status.text(state.connection)
    switch state.connection {
    case .online: self.init(text, "display", .green)
    case .connecting, .waiting, .idle: self.init(text, "arrow.triangle.2.circlepath", .orange)
    case .asleep: self.init(text, "moon.zzz", .secondary)
    case .awaitingApproval: self.init(text, "clock.badge.questionmark", .orange)
    case .revoked, .replaced: self.init(text, "exclamationmark.triangle", .red)
    }
  }

  private init(_ text: String, _ symbol: String, _ color: Color) {
    self.text = text
    self.symbol = symbol
    self.color = color
  }
}

// MARK: - Menu bar

/// The menu bar icon. It also opens the main window at startup: the label exists from launch on.
struct MenuBarLabel: View {
  let model: AppModel
  @Environment(\.openWindow) private var openWindow

  var body: some View {
    label
      .task {
        await model.start()
        if model.shouldOpenWindowAtStartup { showMainWindow(openWindow) }
      }
  }
}

extension MenuBarLabel {
  /// While a session runs the icon turns red, so the person at the Mac always sees it (CLAUDE.md §7.9).
  @ViewBuilder private var label: some View {
    if model.state?.activeSession != nil {
      Image(nsImage: Self.controlledIcon)
    } else {
      Image(systemName: StatusLook(state: model.state, helperAvailable: model.helperAvailable).symbol)
    }
  }

  /// Menu bar images are drawn as templates (monochrome) unless they say otherwise.
  static let controlledIcon: NSImage = {
    let config = NSImage.SymbolConfiguration(pointSize: 15, weight: .semibold)
      .applying(NSImage.SymbolConfiguration(paletteColors: [.systemRed]))
    let image =
      NSImage(systemSymbolName: "record.circle.fill", accessibilityDescription: Strings.Session.title)?
      .withSymbolConfiguration(config) ?? NSImage()
    image.isTemplate = false
    return image
  }()
}

@MainActor
func showMainWindow(_ openWindow: OpenWindowAction) {
  openWindow(id: "main")
  NSApplication.shared.activate()
}

struct MenuContent: View {
  let model: AppModel
  @Environment(\.openWindow) private var openWindow

  var body: some View {
    let look = StatusLook(state: model.state, helperAvailable: model.helperAvailable)
    if let session = model.state?.activeSession {
      Text(Strings.Session.controlledBy(session.viewerUserAgent))
      Text(Strings.Session.since(session.startedAt))
      Button(Strings.Session.disconnect) { Task { await model.endSession() } }
      Divider()
    }
    Text(look.text)
    if let record = model.state?.enrollment {
      Text("\(record.orgName) · \(record.serverURL)")
    }
    Divider()
    Button(Strings.openWindow) { showMainWindow(openWindow) }
    SettingsLink { Text(Strings.settings) }
      .keyboardShortcut(",")
    Divider()
    Button(Strings.quit) { NSApplication.shared.terminate(nil) }
      .keyboardShortcut("q")
  }
}

// MARK: - Main window

struct MainWindow: View {
  let model: AppModel

  var body: some View {
    Form {
      BackgroundServiceNotice(model: model)
      if let error = model.lastError {
        Section { Label(error, systemImage: "exclamationmark.circle").foregroundStyle(.red) }
      }
      if !model.helperAvailable {
        Section { Label(Strings.helperStarting, systemImage: "hourglass") }
      } else if let state = model.state {
        if let session = state.activeSession {
          SessionSection(model: model, session: session)
        }
        if let record = state.enrollment {
          DeviceSection(model: model, state: state, record: record)
          PermissionsSection(model: model, missing: state.permissionsMissing)
        } else {
          EnrollSection(model: model, lastRevokedAt: state.lastRevokedAt)
        }
      }
    }
    .formStyle(.grouped)
    .frame(minWidth: 480, idealWidth: 520, minHeight: 420)
    .task { await model.start() }
  }
}

struct BackgroundServiceNotice: View {
  let model: AppModel

  var body: some View {
    switch model.agentStatus {
    case .requiresApproval:
      Section {
        Text(Strings.Background.requiresApproval)
        Button(Strings.Background.openLoginItems) { model.openLoginItemsSettings() }
      }
    case .notFound:
      Section { Text(Strings.Background.notFound).foregroundStyle(.red) }
    default:
      EmptyView()
    }
  }
}

struct EnrollSection: View {
  let model: AppModel
  let lastRevokedAt: Date?

  @State private var token = ""
  @State private var deviceName = Host.current().localizedName ?? "Mac"
  @State private var preview: EnrollmentPreview?
  @State private var busy = false

  var body: some View {
    Section(Strings.Enroll.title) {
      if let lastRevokedAt {
        Label(Strings.Enroll.revoked(at: lastRevokedAt), systemImage: "exclamationmark.triangle")
          .foregroundStyle(.orange)
      }
      Text(Strings.Enroll.intro).foregroundStyle(.secondary)
      LabeledContent(Strings.Enroll.server) {
        VStack(alignment: .trailing) {
          Text(model.settings.serverURL.isEmpty ? "—" : model.settings.serverURL).textSelection(.enabled)
          SettingsLink { Text(Strings.Enroll.changeServer) }.buttonStyle(.link)
        }
      }
      TextField(Strings.Enroll.token, text: $token, prompt: Text(Strings.Enroll.tokenPlaceholder))
        .font(.body.monospaced())
        .disabled(preview != nil || busy)
      TextField(Strings.Enroll.deviceName, text: $deviceName)
        .disabled(busy)
      if preview == nil {
        HStack {
          Spacer()
          Button(Strings.Enroll.check) { Task { await check() } }
            .keyboardShortcut(.defaultAction)
            .disabled(token.trimmingCharacters(in: .whitespaces).isEmpty || busy)
        }
      }
    }
    if let preview {
      Section(Strings.Enroll.confirmTitle) {
        LabeledContent(Strings.Enroll.organization, value: preview.orgName)
        LabeledContent(Strings.Enroll.account, value: preview.accountMasked)
        LabeledContent(
          Strings.Enroll.accessUntil,
          value: preview.expiresAt?.formatted(date: .abbreviated, time: .shortened) ?? Strings.Enroll.forever)
        HStack {
          Spacer()
          Button(Strings.cancel) { self.preview = nil }.disabled(busy)
          Button(Strings.Enroll.confirm) { Task { await enroll() } }
            .keyboardShortcut(.defaultAction)
            .disabled(busy || deviceName.trimmingCharacters(in: .whitespaces).isEmpty)
        }
      }
    }
  }

  private func check() async {
    busy = true
    defer { busy = false }
    preview = await model.preview(token: token)
  }

  private func enroll() async {
    busy = true
    defer { busy = false }
    if await model.enroll(token: token, deviceName: deviceName.trimmingCharacters(in: .whitespaces)) {
      token = ""
      preview = nil
    } else {
      preview = nil
    }
  }
}

struct SessionSection: View {
  let model: AppModel
  let session: ActiveSessionInfo

  var body: some View {
    Section(Strings.Session.title) {
      Label(Strings.Session.controlledBy(session.viewerUserAgent), systemImage: "record.circle.fill")
        .foregroundStyle(.red)
      Text(Strings.Session.since(session.startedAt)).foregroundStyle(.secondary)
      if let connection = session.connection {
        Text(connection == .direct ? Strings.Session.direct : Strings.Session.relay).foregroundStyle(.secondary)
      }
      Button(Strings.Session.disconnect, role: .destructive) { Task { await model.endSession() } }
    }
  }
}

struct DeviceSection: View {
  let model: AppModel
  let state: HelperState
  let record: EnrollmentRecord
  @State private var confirmUnenroll = false

  var body: some View {
    let look = StatusLook(state: state, helperAvailable: true)
    Section(Strings.Device.title) {
      LabeledContent(Strings.Device.status) {
        Label(look.text, systemImage: look.symbol).foregroundStyle(look.color)
      }
      if case .online(let name) = state.connection, !name.isEmpty {
        LabeledContent(Strings.Device.name, value: name)
      }
      LabeledContent(Strings.Device.server, value: record.serverURL)
      LabeledContent(Strings.Device.account, value: "\(record.accountMasked) · \(record.orgName)")
      LabeledContent(
        Strings.Device.accessUntil,
        value: record.accessExpiresAt?.formatted(date: .abbreviated, time: .shortened) ?? Strings.Enroll.forever)
      LabeledContent(
        Strings.Device.key,
        value: record.keyKind == .secureEnclave ? Strings.Device.keyEnclave : Strings.Device.keySoftware)
      if record.status == .pending {
        Text(Strings.Device.pending).foregroundStyle(.orange)
      }
      HStack {
        Button(Strings.Device.unenroll, role: .destructive) { confirmUnenroll = true }
        Spacer()
        switch state.connection {
        case .replaced, .waiting, .idle:
          Button(Strings.Device.reconnect) { Task { await model.reconnect() } }
        default:
          EmptyView()
        }
      }
    }
    .confirmationDialog(Strings.Device.unenrollTitle, isPresented: $confirmUnenroll) {
      Button(Strings.Device.unenrollConfirm, role: .destructive) { Task { await model.unenroll() } }
    } message: {
      Text(Strings.Device.unenrollMessage)
    }
  }
}

struct PermissionsSection: View {
  let model: AppModel
  let missing: [PermissionKind]

  var body: some View {
    Section(Strings.Permissions.title) {
      Text(Strings.Permissions.intro).foregroundStyle(.secondary)
      ForEach(PermissionKind.allCases, id: \.self) { kind in
        let granted = !missing.contains(kind)
        LabeledContent(Strings.Permissions.name(kind)) {
          HStack {
            Label(
              granted ? Strings.Permissions.granted : Strings.Permissions.missing,
              systemImage: granted ? "checkmark.circle.fill" : "xmark.circle"
            )
            .foregroundStyle(granted ? .green : .orange)
            if !granted {
              Button(Strings.Permissions.request) { Task { await model.requestPermission(kind) } }
              Button(Strings.Permissions.openSettings) {
                if let url = Strings.Permissions.settingsURL(kind) { NSWorkspace.shared.open(url) }
              }
            }
          }
        }
      }
    }
  }
}

// MARK: - Settings

struct SettingsView: View {
  let model: AppModel
  @State private var server = ""
  @State private var confirmServer = false
  @State private var saved = false

  var body: some View {
    Form {
      Section {
        Toggle(
          Strings.Settings.launchAtLogin,
          isOn: Binding(get: { model.launchAtLogin }, set: { model.setLaunchAtLogin($0) }))
        Text(Strings.Settings.launchAtLoginHint).font(.caption).foregroundStyle(.secondary)
        Toggle(
          Strings.Settings.openWindow,
          isOn: Binding(get: { model.settings.openWindowAtStartup }, set: { model.settings.openWindowAtStartup = $0 }))
        Toggle(
          Strings.Settings.keepAwake,
          isOn: Binding(get: { model.settings.keepAwake }, set: { on in Task { await model.setKeepAwake(on) } }))
        Text(Strings.Settings.keepAwakeHint).font(.caption).foregroundStyle(.secondary)
        Toggle(
          Strings.Settings.notify,
          isOn: Binding(get: { model.settings.notifyOnSession }, set: { on in Task { await model.setNotify(on) } }))
      }
      Section(Strings.Settings.server) {
        TextField(Strings.Settings.server, text: $server, prompt: Text("https://rdesk.example.com"))
          .labelsHidden()
          .onSubmit(save)
        HStack {
          if saved { Text(Strings.Settings.saved).foregroundStyle(.secondary) }
          if model.validatedServerURL(server) == nil, !server.isEmpty {
            Text(Strings.Errors.serverURLInvalid).foregroundStyle(.red)
          }
          Spacer()
          Button(Strings.Settings.save, action: save).disabled(model.validatedServerURL(server) == nil)
        }
      }
    }
    .formStyle(.grouped)
    .frame(width: 460)
    .onAppear { server = model.settings.serverURL }
    .confirmationDialog(Strings.Settings.changeServerTitle, isPresented: $confirmServer) {
      Button(Strings.Settings.changeServerConfirm, role: .destructive) {
        Task {
          if await model.unenroll() { apply() }
        }
      }
    } message: {
      Text(Strings.Settings.changeServerMessage)
    }
  }

  private func save() {
    guard let normalized = model.validatedServerURL(server) else { return }
    if let record = model.state?.enrollment, record.serverURL != normalized {
      confirmServer = true
    } else {
      apply()
    }
  }

  private func apply() {
    guard let normalized = model.validatedServerURL(server) else { return }
    model.settings.serverURL = normalized
    server = normalized
    saved = true
  }
}
