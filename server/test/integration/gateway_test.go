//go:build integration

package integration_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/testkit"
)

func dialAgent(t testing.TB, e *testkit.Env) *websocket.Conn {
	t.Helper()
	c, _, err := websocket.Dial(context.Background(), e.WSURL("/v1/agent/ws"), nil) //nolint:bodyclose // the WebSocket owns the response
	if err != nil {
		t.Fatal(err)
	}
	c.SetReadLimit(1 << 20)
	t.Cleanup(func() { _ = c.CloseNow() })
	return c
}

func sendAgent(t testing.TB, c *websocket.Conn, f *rdeskv1.AgentFrame) {
	t.Helper()
	f.Version = 1
	b, err := proto.Marshal(f)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := c.Write(ctx, websocket.MessageBinary, b); err != nil {
		t.Fatalf("agent write: %v", err)
	}
}

// readAgent returns the next frame, or the close code if the server closed the socket.
func readAgent(t testing.TB, c *websocket.Conn) (*rdeskv1.ServerFrame, websocket.StatusCode) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, b, err := c.Read(ctx)
	if err != nil {
		if code := websocket.CloseStatus(err); code != -1 {
			return nil, code
		}
		t.Fatalf("agent read: %v", err)
	}
	var f rdeskv1.ServerFrame
	if err := proto.Unmarshal(b, &f); err != nil {
		t.Fatal(err)
	}
	return &f, 0
}

// connectAgent authenticates a. sign false sends a signature of a stranger.
func connectAgent(t testing.TB, e *testkit.Env, a *agent, id uuid.UUID, sign bool) (*websocket.Conn, websocket.StatusCode) {
	t.Helper()
	c := dialAgent(t, e)
	sendAgent(t, c, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Hello{Hello: &rdeskv1.Hello{
		DeviceId: id.String(), AgentVersion: "0.1.0 (1)", OsVersion: "26.4.1"}}})
	f, code := readAgent(t, c)
	if code != 0 {
		return c, code
	}
	ch := f.GetAuthChallenge()
	if ch == nil {
		t.Fatalf("want AuthChallenge, got %v", f)
	}
	signer := a
	if !sign {
		signer = newAgent(t)
	}
	sendAgent(t, c, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_AuthResponse{AuthResponse: &rdeskv1.AuthResponse{
		Signature: signer.sign(t, ch.Nonce, id)}}})
	f, code = readAgent(t, c)
	if f != nil && f.GetRevoked() != nil { // a revoked device is told so, then closed
		f, code = readAgent(t, c)
	}
	if code != 0 {
		return c, code
	}
	if f.GetAuthOk() == nil {
		t.Fatalf("want AuthOk, got %v", f)
	}
	return c, 0
}

func mustConnect(t testing.TB, e *testkit.Env, a *agent, id uuid.UUID) *websocket.Conn {
	t.Helper()
	c, code := connectAgent(t, e, a, id, true)
	if code != 0 {
		t.Fatalf("agent refused with %d", code)
	}
	return c
}

// wsViewer is a browser tab.
type wsViewer struct {
	t testing.TB
	c *websocket.Conn
}

func dialViewer(t testing.TB, e *testkit.Env, session string) *wsViewer {
	t.Helper()
	h := http.Header{}
	h.Set("Origin", testkit.PublicURL)
	h.Set("Cookie", "__Host-rdesk_session="+session)
	c, _, err := websocket.Dial(context.Background(), e.WSURL("/v1/viewer/ws"), &websocket.DialOptions{HTTPHeader: h}) //nolint:bodyclose // the WebSocket owns the response
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = c.CloseNow() })
	return &wsViewer{t: t, c: c}
}

func (v *wsViewer) send(f *rdeskv1.ViewerFrame) {
	v.t.Helper()
	f.Version = 1
	b, _ := proto.Marshal(f)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := v.c.Write(ctx, websocket.MessageBinary, b); err != nil {
		v.t.Fatalf("viewer write: %v", err)
	}
}

func (v *wsViewer) read() (*rdeskv1.ViewerServerFrame, websocket.StatusCode) {
	v.t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, b, err := v.c.Read(ctx)
	if err != nil {
		if code := websocket.CloseStatus(err); code != -1 {
			return nil, code
		}
		v.t.Fatalf("viewer read: %v", err)
	}
	var f rdeskv1.ViewerServerFrame
	if err := proto.Unmarshal(b, &f); err != nil {
		v.t.Fatal(err)
	}
	return &f, 0
}

func (v *wsViewer) join(session string) {
	v.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_SessionJoin{SessionJoin: &rdeskv1.SessionJoin{SessionId: session}}})
}

// presenceOf waits for a DevicePresence of id with the wanted state.
func (v *wsViewer) presenceOf(id uuid.UUID, want rdeskv1.DevicePresenceState) {
	v.t.Helper()
	for range 20 {
		f, code := v.read()
		if code != 0 {
			v.t.Fatalf("viewer closed with %d", code)
		}
		if p := f.GetDevicePresence(); p != nil && p.DeviceId == id.String() && p.State == want {
			return
		}
	}
	v.t.Fatalf("no %v presence for %s", want, id)
}

// eventually polls cond in real time; the gateway's sweeper runs on a real ticker.
func eventually(t testing.TB, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		if cond() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for %s", what)
}

func deviceState(e *testkit.Env, session string, id uuid.UUID) string {
	r := e.Do(testkit.Request{Method: "GET", Path: "/v1/devices/" + id.String(), Session: session})
	if p, ok := r.Body["presence"].(map[string]any); ok {
		s, _ := p["state"].(string)
		return s
	}
	return ""
}

func createSession(e *testkit.Env, session string, id uuid.UUID) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: "/v1/devices/" + id.String() + "/sessions", Session: session})
}

type fixture struct {
	e       *testkit.Env
	u       testkit.User
	session string
	a       *agent
	id      uuid.UUID
}

func newFixture(t *testing.T, env ...string) fixture {
	t.Helper()
	e := testkit.New(t, env...)
	u := e.CreateOrgUser("Home", "owner@example.com")
	a, id := enrolled(t, e, u, "Mac")
	return fixture{e: e, u: u, session: e.SignIn(u), a: a, id: id}
}

// startSession creates a session with a connected agent and a viewer that joined, and walks it to
// connecting. It returns the pieces.
func (f fixture) startSession(t *testing.T, agentWS *websocket.Conn) (string, *wsViewer) {
	t.Helper()
	res := createSession(f.e, f.session, f.id)
	if res.Status != http.StatusCreated {
		t.Fatalf("create session: %d %v", res.Status, res.Body)
	}
	sid := res.Body["session_id"].(string)
	v := dialViewer(t, f.e, f.session)
	v.join(sid)
	fr, code := readAgent(t, agentWS)
	if code != 0 || fr.GetSessionRequest() == nil || fr.GetSessionRequest().SessionId != sid {
		t.Fatalf("agent wanted SessionRequest for %s, got %v (%d)", sid, fr, code)
	}
	return sid, v
}

func TestAgentAuthentication(t *testing.T) {
	f := newFixture(t)

	t.Run("accepted", func(t *testing.T) {
		c := mustConnect(t, f.e, f.a, f.id)
		eventually(t, "online", func() bool { return deviceState(f.e, f.session, f.id) == "online" })
		_ = c.Close(websocket.StatusNormalClosure, "")
		eventually(t, "offline", func() bool { return deviceState(f.e, f.session, f.id) == "offline" })
	})
	t.Run("wrong signature", func(t *testing.T) {
		if _, code := connectAgent(t, f.e, f.a, f.id, false); code != 4401 {
			t.Fatalf("close code %d, want 4401", code)
		}
	})
	t.Run("unknown device", func(t *testing.T) {
		if _, code := connectAgent(t, f.e, f.a, uuid.Must(uuid.NewV7()), true); code != 4401 && code != 4403 {
			t.Fatalf("close code %d", code)
		}
	})
	t.Run("expired", func(t *testing.T) {
		c := dialAgent(t, f.e)
		time.Sleep(200 * time.Millisecond)  // let the server start the deadline on the fake clock first
		f.e.Clock.Advance(11 * time.Second) // no Hello within the 10 s deadline
		if _, code := readAgent(t, c); code != 4401 {
			t.Fatalf("close code %d, want 4401", code)
		}
	})
	t.Run("revoked", func(t *testing.T) {
		g := newFixture(t)
		if _, err := g.e.Services.Devices.Revoke(context.Background(), g.u.OrgID, g.id, devicessvc.CLIActor()); err != nil {
			t.Fatal(err)
		}
		if _, code := connectAgent(t, g.e, g.a, g.id, true); code != 4403 {
			t.Fatalf("close code %d, want 4403", code)
		}
	})
}

func TestAgentReplacement(t *testing.T) {
	f := newFixture(t)
	first := mustConnect(t, f.e, f.a, f.id)
	second := mustConnect(t, f.e, f.a, f.id)
	if _, code := readAgent(t, first); code != 4409 {
		t.Fatalf("old connection closed with %d, want 4409", code)
	}
	// The newcomer is still the live one.
	if got := deviceState(f.e, f.session, f.id); got != "online" {
		t.Fatalf("state %q after replacement", got)
	}
	sendAgent(t, second, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Heartbeat{Heartbeat: &rdeskv1.Heartbeat{}}})
}

func TestHeartbeatTimeoutAndSleep(t *testing.T) {
	f := newFixture(t)
	c := mustConnect(t, f.e, f.a, f.id)
	eventually(t, "online", func() bool { return deviceState(f.e, f.session, f.id) == "online" })

	// Silence past RDESK_PRESENCE_TIMEOUT (60 s by default): lost, so offline.
	f.e.Clock.Advance(61 * time.Second)
	if _, code := readAgent(t, c); code == 0 {
		t.Fatal("the silent agent was not closed")
	}
	eventually(t, "offline", func() bool { return deviceState(f.e, f.session, f.id) == "offline" })

	// WILL_SLEEP before the socket drops means sleep.
	c2 := mustConnect(t, f.e, f.a, f.id)
	sendAgent(t, c2, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_StateUpdate{StateUpdate: &rdeskv1.StateUpdate{
		State: rdeskv1.AgentState_AGENT_STATE_WILL_SLEEP}}})
	time.Sleep(50 * time.Millisecond)
	_ = c2.Close(websocket.StatusGoingAway, "")
	eventually(t, "sleep", func() bool { return deviceState(f.e, f.session, f.id) == "sleep" })
}

func TestViewerSnapshotAndPresenceStream(t *testing.T) {
	f := newFixture(t)
	v := dialViewer(t, f.e, f.session)
	v.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_SubscribeDevices{SubscribeDevices: &rdeskv1.SubscribeDevices{}}})
	snap, _ := v.read()
	if snap.GetDevicePresence() == nil || snap.GetDevicePresence().DeviceId != f.id.String() {
		t.Fatalf("snapshot: %v", snap)
	}
	mustConnect(t, f.e, f.a, f.id)
	v.presenceOf(f.id, rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_ONLINE)

	v.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Ping{Ping: &rdeskv1.Ping{TsMs: 7}}})
	for range 5 {
		if fr, _ := v.read(); fr.GetPong() != nil && fr.GetPong().TsMs == 7 {
			return
		}
	}
	t.Fatal("no Pong")
}

func TestViewerNeedsOriginAndMFA(t *testing.T) {
	f := newFixture(t)
	// A wrong Origin is refused at the upgrade (403); a missing or half-signed-in cookie is accepted
	// and closed with 4401, so the browser can read the code.
	dial := func(origin, cookie string) int {
		h := http.Header{}
		if origin != "" {
			h.Set("Origin", origin)
		}
		if cookie != "" {
			h.Set("Cookie", "__Host-rdesk_session="+cookie)
		}
		c, res, err := websocket.Dial(context.Background(), f.e.WSURL("/v1/viewer/ws"), &websocket.DialOptions{HTTPHeader: h}) //nolint:bodyclose // the WebSocket owns the response
		if err != nil {
			if res == nil {
				return 0
			}
			return res.StatusCode
		}
		defer func() { _ = c.CloseNow() }()
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_, _, err = c.Read(ctx)
		return int(websocket.CloseStatus(err))
	}
	if s := dial("https://evil.example", f.session); s != 403 {
		t.Fatalf("foreign origin: %d", s)
	}
	if s := dial("", f.session); s != 403 {
		t.Fatalf("no origin: %d", s)
	}
	if s := dial(testkit.PublicURL, ""); s != 4401 {
		t.Fatalf("no cookie: %d", s)
	}
	pre := f.e.Login(f.u).Session() // password only, no TOTP yet
	if s := dial(testkit.PublicURL, pre); s != 4401 {
		t.Fatalf("pre-MFA session: %d", s)
	}
}

func TestSessionHappyPathAndSignaling(t *testing.T) {
	f := newFixture(t)
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, v := f.startSession(t, ag)

	// The agent accepts: the viewer gets SessionReady.
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
	if fr, _ := v.read(); fr.GetSessionReady() == nil {
		t.Fatalf("want SessionReady, got %v", fr)
	}
	// Offer goes agent → viewer, answer viewer → agent.
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Signal{Signal: &rdeskv1.Signal{
		SessionId: sid, Payload: &rdeskv1.Signal_Offer{Offer: &rdeskv1.SdpOffer{Sdp: "v=0 offer"}}}}})
	if fr, _ := v.read(); fr.GetSignal().GetOffer().GetSdp() != "v=0 offer" {
		t.Fatalf("offer not relayed: %v", fr)
	}
	v.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Signal{Signal: &rdeskv1.Signal{
		SessionId: sid, Payload: &rdeskv1.Signal_Answer{Answer: &rdeskv1.SdpAnswer{Sdp: "v=0 answer"}}}}})
	if fr, _ := readAgent(t, ag); fr.GetSignal().GetAnswer().GetSdp() != "v=0 answer" {
		t.Fatalf("answer not relayed: %v", fr)
	}
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionConnected{SessionConnected: &rdeskv1.SessionConnected{
		SessionId: sid, ConnectionType: rdeskv1.ConnectionType_CONNECTION_TYPE_P2P}}})
	eventually(t, "active session on the device", func() bool {
		r := f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session})
		return r.Body["state"] == "active"
	})

	// Ending from the REST side tells both ends.
	res := f.e.Do(testkit.Request{Method: "DELETE", Path: "/v1/sessions/" + sid, Session: f.session})
	if res.Status != http.StatusNoContent {
		t.Fatalf("delete: %d %v", res.Status, res.Body)
	}
	if fr, _ := v.read(); fr.GetSessionEnded().GetReason() != rdeskv1.SessionEndReason_SESSION_END_REASON_USER_DISCONNECT {
		t.Fatalf("viewer told %v", fr)
	}
	if fr, _ := readAgent(t, ag); fr.GetSessionEnd() == nil {
		t.Fatalf("agent told %v", fr)
	}
	// The device is free again.
	if r := createSession(f.e, f.session, f.id); r.Status != http.StatusCreated {
		t.Fatalf("second session after the first ended: %d %v", r.Status, r.Body)
	}
	if body := f.e.Metrics.Handler(); body == nil {
		t.Fatal("no metrics handler")
	}
}

func TestSessionLockAndTakeover(t *testing.T) {
	f := newFixture(t)
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, old := f.startSession(t, ag)
	// Make the session active before the clock moves (NextStep below is 30 s on the fake clock, which
	// would otherwise expire the connecting session).
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
	if fr, _ := old.read(); fr.GetSessionReady() == nil {
		t.Fatalf("want SessionReady, got %v", fr)
	}
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionConnected{SessionConnected: &rdeskv1.SessionConnected{
		SessionId: sid, ConnectionType: rdeskv1.ConnectionType_CONNECTION_TYPE_P2P}}})
	eventually(t, "active", func() bool {
		return f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session}).Body["state"] == "active"
	})

	r := createSession(f.e, f.session, f.id)
	if r.Status != http.StatusConflict || r.Body["code"] != "session_active" {
		t.Fatalf("second session: %d %v", r.Status, r.Body)
	}
	if _, ok := r.Body["holder"].(map[string]any); !ok {
		t.Fatalf("409 carries no holder: %v", r.Body)
	}

	takeover := func(code string) *testkit.Response {
		return f.e.Do(testkit.Request{Method: "POST", Path: "/v1/devices/" + f.id.String() + "/sessions/takeover",
			Session: f.session, Body: map[string]string{"totp_code": code}})
	}
	if w := takeover("000000"); w.Status != http.StatusForbidden {
		t.Fatalf("takeover with a wrong code: %d %v", w.Status, w.Body)
	}
	if st := f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session}).Body["state"]; st == "ended" {
		t.Fatal("the old session ended on a failed takeover")
	}
	f.e.NextStep()
	w := takeover(f.e.TOTP(f.u))
	if w.Status != http.StatusCreated || w.Body["session_id"] == sid {
		t.Fatalf("takeover: %d %v", w.Status, w.Body)
	}
	fr, _ := old.read()
	if fr.GetSessionEnded().GetReason() != rdeskv1.SessionEndReason_SESSION_END_REASON_TAKEN_OVER {
		t.Fatalf("old viewer told %v", fr)
	}
	if _, code := old.read(); code != 4409 {
		t.Fatalf("old viewer closed with %d, want 4409", code)
	}
}

func TestSessionTimeouts(t *testing.T) {
	endReason := func(v *wsViewer) rdeskv1.SessionEndReason {
		for range 10 {
			fr, code := v.read()
			if code != 0 {
				t.Fatalf("closed %d before SessionEnded", code)
			}
			if e := fr.GetSessionEnded(); e != nil {
				return e.Reason
			}
		}
		t.Fatal("no SessionEnded")
		return 0
	}

	t.Run("agent does not accept", func(t *testing.T) {
		f := newFixture(t)
		ag := mustConnect(t, f.e, f.a, f.id)
		_, v := f.startSession(t, ag)
		f.e.Clock.Advance(16 * time.Second)
		if r := endReason(v); r != rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_TIMEOUT {
			t.Fatalf("reason %v", r)
		}
	})
	t.Run("ICE never completes", func(t *testing.T) {
		f := newFixture(t)
		ag := mustConnect(t, f.e, f.a, f.id)
		sid, v := f.startSession(t, ag)
		sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
		if fr, _ := v.read(); fr.GetSessionReady() == nil {
			t.Fatalf("want SessionReady, got %v", fr)
		}
		f.e.Clock.Advance(31 * time.Second)
		if r := endReason(v); r != rdeskv1.SessionEndReason_SESSION_END_REASON_ICE_FAILED {
			t.Fatalf("reason %v", r)
		}
	})
	t.Run("viewer vanishes", func(t *testing.T) {
		f := newFixture(t)
		ag := mustConnect(t, f.e, f.a, f.id)
		sid, v := f.startSession(t, ag)
		sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
		_, _ = v.read()
		sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionConnected{SessionConnected: &rdeskv1.SessionConnected{
			SessionId: sid, ConnectionType: rdeskv1.ConnectionType_CONNECTION_TYPE_P2P}}})
		eventually(t, "active", func() bool {
			return f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session}).Body["state"] == "active"
		})
		_ = v.c.CloseNow()
		time.Sleep(200 * time.Millisecond) // let the server notice the loss before the clock moves
		f.e.Clock.Advance(31 * time.Second)
		fr, _ := readAgent(t, ag)
		if fr.GetSessionEnd().GetReason() != rdeskv1.SessionEndReason_SESSION_END_REASON_VIEWER_LOST {
			t.Fatalf("agent told %v", fr)
		}
	})
}

func TestRevokeClosesAgentAndEndsSession(t *testing.T) {
	f := newFixture(t)
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, v := f.startSession(t, ag)

	start := time.Now()
	if _, err := f.e.Services.Devices.Revoke(context.Background(), f.u.OrgID, f.id, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	var sawRevoked bool
	for {
		fr, code := readAgent(t, ag)
		if code != 0 {
			if code != 4403 {
				t.Fatalf("closed with %d, want 4403", code)
			}
			break
		}
		sawRevoked = sawRevoked || fr.GetRevoked() != nil
	}
	if !sawRevoked {
		t.Error("no Revoked frame before the close")
	}
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("took %v to close the agent", d)
	}
	fr, _ := v.read()
	if fr.GetSessionEnded().GetReason() != rdeskv1.SessionEndReason_SESSION_END_REASON_DEVICE_REVOKED {
		t.Fatalf("viewer told %v", fr)
	}
	r := f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session})
	if r.Body["state"] != "ended" {
		t.Fatalf("session %v", r.Body)
	}
}

func TestSignalingIsolatedBetweenOrganizations(t *testing.T) {
	f := newFixture(t)
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, owner := f.startSession(t, ag)
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
	_, _ = owner.read()

	other := f.e.CreateOrgUser("Other", "b@example.net")
	stranger := dialViewer(t, f.e, f.e.SignIn(other))
	// The stranger tries to join and to inject a signal into the session of the other organization.
	stranger.join(sid)
	stranger.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Signal{Signal: &rdeskv1.Signal{
		SessionId: sid, Payload: &rdeskv1.Signal_Answer{Answer: &rdeskv1.SdpAnswer{Sdp: "evil"}}}}})

	// The agent must see nothing from them: its next frame is the one the real viewer sends.
	owner.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Signal{Signal: &rdeskv1.Signal{
		SessionId: sid, Payload: &rdeskv1.Signal_Answer{Answer: &rdeskv1.SdpAnswer{Sdp: "genuine"}}}}})
	fr, _ := readAgent(t, ag)
	if got := fr.GetSignal().GetAnswer().GetSdp(); got != "genuine" {
		t.Fatalf("the agent received %q", got)
	}
	if strings.Contains(f.e.Logs.String(), "evil") {
		t.Fatal("SDP was logged")
	}
	if errors.Is(nil, nil) && deviceState(f.e, f.session, f.id) == "" {
		t.Fatal("device unreadable")
	}
}

func TestSessionAgentLost(t *testing.T) {
	f := newFixture(t)
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, v := f.startSession(t, ag)
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
	_, _ = v.read()
	_ = ag.CloseNow()
	time.Sleep(200 * time.Millisecond) // let the server see the loss before the clock moves
	f.e.Clock.Advance(31 * time.Second)
	for range 10 {
		fr, code := v.read()
		if code != 0 {
			t.Fatalf("closed %d before SessionEnded", code)
		}
		if e := fr.GetSessionEnded(); e != nil {
			if e.Reason != rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_LOST {
				t.Fatalf("reason %v", e.Reason)
			}
			return
		}
	}
	t.Fatal("no SessionEnded")
}

func TestSessionMaxDurationAuditAndMetrics(t *testing.T) {
	// Long grace periods, so that only the maximum duration can end the session.
	f := newFixture(t, "RDESK_SESSION_MAX=5m", "RDESK_PRESENCE_TIMEOUT=30m", "RDESK_VIEWER_GRACE=30m", "RDESK_AGENT_GRACE=30m")
	ag := mustConnect(t, f.e, f.a, f.id)
	sid, v := f.startSession(t, ag)
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: sid}}})
	_, _ = v.read()
	sendAgent(t, ag, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionConnected{SessionConnected: &rdeskv1.SessionConnected{
		SessionId: sid, ConnectionType: rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_UDP}}})
	eventually(t, "active", func() bool {
		return f.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + sid, Session: f.session}).Body["state"] == "active"
	})
	if g := scrape(t, f.e); !strings.Contains(g, "rdesk_sessions_active 1") || !strings.Contains(g, "rdesk_agents_connected 1") {
		t.Fatalf("gauges while active:\n%s", g)
	}

	f.e.Clock.Advance(5*time.Minute + time.Second)
	fr, code := readAgent(t, ag)
	if code != 0 || fr.GetSessionEnd().GetReason() != rdeskv1.SessionEndReason_SESSION_END_REASON_MAX_DURATION {
		t.Fatalf("agent told %v (%d)", fr, code)
	}
	eventually(t, "audit", func() bool { return auditActions(t, f.e, f.u)[auditsvc.ActionSessionEnded] == 1 })
	acts := auditActions(t, f.e, f.u)
	if acts[auditsvc.ActionSessionStarted] != 1 {
		t.Fatalf("audit actions %v", acts)
	}
	g := scrape(t, f.e)
	if !strings.Contains(g, `rdesk_sessions_ended_total{connection_type="relay_udp",reason="MAX_DURATION"} 1`) {
		t.Fatalf("counter missing:\n%s", g)
	}
	if !strings.Contains(g, "rdesk_sessions_active 0") {
		t.Fatalf("gauge after the end:\n%s", g)
	}
}

func scrape(t *testing.T, e *testkit.Env) string {
	t.Helper()
	rec := httptest.NewRecorder()
	e.Metrics.Handler().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	return rec.Body.String()
}
