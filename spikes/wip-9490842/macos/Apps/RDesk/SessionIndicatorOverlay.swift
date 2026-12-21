import SwiftUI

/// Overlay window that appears over the screen when a remote session is active.
/// - Red border around screen
/// - Transparent, ignores mouse events
/// - Visible on all spaces
/// - Excluded from SCShareableContent capture
public struct SessionIndicatorOverlay: View {
  @State private var isActive = false
  @State private var screenSize: NSSize = NSSize(width: 1920, height: 1080)

  var body: some View {
    GeometryReader { geo in
      ZStack {
        if isActive {
          // Transparent full-screen window with thin red border
          Color.clear
            .frame(width: screenSize.width, height: screenSize.height)
            .background(.thinMaterial) // subtle blur
            .overlay(
              Rectangle()
                .stroke(Color.red.lineWidth(2))
                .frame(width: screenSize.width, height: screenSize.height)
            )
        }
      }
    }
    .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { _ in
      // Check if a session is active via AppState or SessionMachine
      // For now: just a placeholder binding
    }
  }
}

// MARK: - Color Extension

extension Color {
  static var redLine: Color {
    Color(red: 1.0, green: 0.2, blue: 0.2) // noticeable red
  }
}