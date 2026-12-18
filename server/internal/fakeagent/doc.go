// Package fakeagent is a stand-in for the macOS agent. It speaks the whole protocol of docs/PROTOCOL.md,
// WebRTC included, so that the web client and CI can be tested without a Mac. It is a test tool: it
// records input events, which a real agent never would, and it must never ship in the production image.
package fakeagent
