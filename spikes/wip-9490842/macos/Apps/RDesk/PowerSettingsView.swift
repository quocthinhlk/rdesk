import SwiftUI

// MARK: - Power settings tab (Nguồn điện)

/// "Nguồn điện" settings view: shows the current `pmset -g custom` config and
/// provides Apply (runs `pmset -c sleep 0` with admin confirmation) and Undo.
struct PowerSettingsView: View {
  @State private var settings: [PowerSetting] = []
  @State private var loaded = false

  private let powerSettings = PowerSettings()

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(t.power.description)
        .font(.subheadline)

      // Current config
      if !loaded {
        ProgressView()
      } else {
        VStack(alignment: .leading, spacing: 4) {
          Text(t.power.currentConfig)
            .font(.caption)
          List(settings, id: \.self) { setting in
            Text("\(setting.domain) · \(setting.key) \(setting.value)")
              .font(.caption)
          }
        }
      }

      Text(t.power.recommended)
        .font(.caption)

      HStack {
        Button(t.power.apply) {
          Task {
            try? await powerSettings.applyNeverSleepOnAC()
            settings = await powerSettings.read()
            loaded = true
          }
        }
        Button(t.power.undo) {
          Task {
            try? await powerSettings.undoAcSleep()
            settings = await powerSettings.read()
            loaded = true
          }
        }
      }
      .buttonStyle(.bordered)

      VStack(alignment: .leading, spacing: 4) {
        Text(t.power.notes[0])
          .font(.caption)
        Text(t.power.notes[1])
          .font(.caption)
        Text(t.power.notes[2])
          .font(.caption)
      }
    }
  }
}
