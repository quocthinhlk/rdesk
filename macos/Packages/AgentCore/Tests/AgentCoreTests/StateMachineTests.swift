import Testing
@testable import AgentCore

@Suite struct StateMachineTests {
  @Test func enrollmentFlow() async {
    let machine = EnrollmentMachine()
    await machine.handle(.previewRequested("rdt_token"))
    #expect(machine.state == .previewing)
    await machine.handle(.consentConfirmed("t***@example.com", "Example Org"))
    #expect(machine.state == .awaitingConsent)
    await machine.handle(.enrollConfirmed())
    #expect(machine.state == .enrolling)
    await machine.handle(.enrollConfirmed())
    #expect(machine.state == .enrolled)
  }

  @Test func enrollmentFailure() async {
    let machine = EnrollmentMachine()
    await machine.handle(.previewRequested("bad"))
    #expect(machine.state == .unenrolled)
  }

  @Test func connectionFlow() async {
    let machine = ConnectionMachine()
    await machine.handle(.connectRequested)
    #expect(machine.state == .connecting)
    await machine.handle(.socketOpened)
    await machine.handle(.helloSent)
    #expect(machine.state == .authenticating)
    await machine.handle(.authOkReceived(20))
    #expect(machine.state == .online)
    #expect(machine.heartbeatIntervalS == 20)
  }

  @Test func backoffSequence() async {
    let machine = ConnectionMachine()
    await machine.handle(.connectRequested)
    await machine.handle(.socketOpened)
    await machine.handle(.helloSent)
    await machine.handle(.authOkReceived(20))
    await machine.handle(.closed(code: 1000, reason: "normal"))
    #expect(machine.state == .backoff(0))
  }

  @Test func revokedResetsCredential() async {
    let machine = ConnectionMachine()
    await machine.handle(.connectRequested)
    await machine.handle(.socketOpened)
    await machine.handle(.helloSent)
    await machine.handle(.authOkReceived(20))
    await machine.handle(.revoked)
    #expect(machine.state == .revoked)
    await machine.handle(.unenroll)
    #expect(machine.state == .unenrolled)
  }
}
