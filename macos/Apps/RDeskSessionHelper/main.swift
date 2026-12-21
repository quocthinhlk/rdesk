import AgentCore
import Foundation

// RDeskSessionHelper: a LaunchAgent that RDesk.app starts on demand through its Mach service
// (macos/LaunchAgents). It holds the device key and the connection to the server; capture, media and input
// arrive in stage 3.
let controller = AgentController()
let listener = HelperListener(controller: controller)
Task {
  // Load the stored enrollment before the app can ask for it.
  await controller.boot()
  listener.start()
}
dispatchMain()
