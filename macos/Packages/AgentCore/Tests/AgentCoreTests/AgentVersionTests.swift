import Testing

@testable import AgentCore

@Suite struct AgentVersionTests {
  @Test func readsBundleValues() {
    let version = AgentVersion(info: ["CFBundleShortVersionString": "1.2.3", "CFBundleVersion": "45"])
    #expect(version.description == "1.2.3 (45)")
  }

  @Test func fallsBackWhenValuesAreMissing() {
    #expect(AgentVersion(info: nil) == AgentVersion(info: [:]))
    #expect(AgentVersion(info: nil).description == "0.0.0 (0)")
  }
}
