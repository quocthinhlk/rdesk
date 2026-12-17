import SwiftUI

@main
struct MediaProbeApp: App {
  @State private var model = ProbeModel()

  var body: some Scene {
    Window("RDesk MediaProbe", id: "main") {
      ContentView(model: model)
    }
    .windowResizability(.contentMinSize)
  }
}

struct ContentView: View {
  @Bindable var model: ProbeModel
  @AppStorage("server") private var server = "https://"
  @AppStorage("room") private var room = "p02"
  // Never saved. A launch argument (-spikeKey ...) can fill it for automated local tests.
  @State private var key = UserDefaults.standard.string(forKey: "spikeKey") ?? ""

  var body: some View {
    Form {
      LabeledContent("Quyền ghi màn hình") {
        if model.hasPermission {
          Text("Đã cấp")
        } else {
          Button("Xin quyền") { model.requestPermission() }
        }
      }
      TextField("Server", text: $server)
      TextField("Phòng", text: $room)
      SecureField("SPIKE_KEY", text: $key)
      Picker("Cấu hình", selection: presetBinding) {
        ForEach(Preset.all) { Text($0.id).tag($0) }
      }
      Button(model.running ? "Dừng" : "Bắt đầu") {
        if model.running {
          Task { await model.stop() }
        } else {
          model.start(server: server, room: room, key: key)
        }
      }
      .keyboardShortcut(.defaultAction)
      Text(model.summary).monospacedDigit()
      List(model.events.reversed(), id: \.self) { Text($0).font(.caption.monospaced()) }
        .frame(minHeight: 180)
    }
    .formStyle(.grouped)
    .frame(minWidth: 460, minHeight: 520)
    .onAppear {
      if UserDefaults.standard.bool(forKey: "autostart") {
        model.start(server: server, room: room, key: key)
      }
    }
  }

  private var presetBinding: Binding<Preset> {
    Binding(get: { model.preset }, set: { preset in Task { await model.change(to: preset) } })
  }
}
