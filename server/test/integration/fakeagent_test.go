//go:build integration

package integration_test

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/pion/ice/v4"
	"github.com/pion/webrtc/v4"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/fakeagent"
	"github.com/quocthinhlk/rdesk/server/internal/testkit"
)

// rig is a server, a running fakeagent and a signed-in user.
type rig struct {
	t       *testing.T
	e       *testkit.Env
	u       testkit.User
	session string
	agent   *fakeagent.Agent
	id      uuid.UUID
	sandbox string
	state   string
	done    chan error
	stop    context.CancelFunc
}

func startAgent(t *testing.T, mod func(*fakeagent.Config), env ...string) *rig {
	t.Helper()
	e := testkit.New(t, env...)
	u := e.CreateOrgUser("Home", "owner@example.com")
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	cfg := fakeagent.Config{
		Server: e.Server.URL, Token: tok, StateDir: t.TempDir(), Sandbox: filepath.Join(t.TempDir(), "sandbox"),
		DebugAddr: "127.0.0.1:0", SleepFor: time.Second, Logger: quietLogger(),
	}
	if mod != nil {
		mod(&cfg)
	}
	a, err := fakeagent.New(cfg)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	r := &rig{t: t, e: e, u: u, agent: a, sandbox: cfg.Sandbox, state: cfg.StateDir, done: make(chan error, 1), stop: cancel}
	go func() { r.done <- a.Run(ctx); close(r.done) }()
	t.Cleanup(func() {
		cancel()
		select {
		case err := <-r.done:
			_ = err // already checked by the test body
		case <-time.After(10 * time.Second):
			t.Error("fakeagent did not stop")
		}
	})
	select {
	case <-a.Authenticated():
	case err := <-r.done:
		t.Fatalf("fakeagent ended: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("fakeagent was not online within 5 seconds")
	}
	r.id = a.DeviceID()
	r.session = e.SignIn(u)
	return r
}

func (r *rig) stateDir() string { return r.state }

func (r *rig) debug(method, path string, body any) (int, []byte) {
	r.t.Helper()
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(context.Background(), method, r.agent.DebugURL()+path, rd)
	if err != nil {
		r.t.Fatal(err)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		r.t.Fatal(err)
	}
	defer func() { _ = res.Body.Close() }()
	b, _ := io.ReadAll(res.Body)
	return res.StatusCode, b
}

// inputEvents returns the input events the agent recorded after seq.
func (r *rig) inputEvents(since uint64) []fakeagent.Event { return r.agent.Events(since, "input") }

// viewerPC is a browser stand-in: the viewer side of a session, built on pion.
type viewerPC struct {
	t       *testing.T
	r       *rig
	pc      *webrtc.PeerConnection
	ws      *wsViewer
	sid     string
	frames  atomic.Int64
	cursors atomic.Int64

	mu       sync.Mutex
	channels map[string]*webrtc.DataChannel
	ended    chan rdeskv1.SessionEndReason
	fileCh   chan *rdeskv1.FileMessage
	clipCh   chan *rdeskv1.ClipboardMessage
	ctrlCh   chan *rdeskv1.ControlMessage
}

func (r *rig) openSession() *viewerPC {
	r.t.Helper()
	t := r.t
	res := createSession(r.e, r.session, r.id)
	if res.Status != http.StatusCreated {
		t.Fatalf("create session: %d %v", res.Status, res.Body)
	}
	sid := res.Body["session_id"].(string)
	var servers []webrtc.ICEServer
	if list, ok := res.Body["ice_servers"].([]any); ok {
		for _, it := range list {
			m := it.(map[string]any)
			s := webrtc.ICEServer{}
			for _, u := range m["urls"].([]any) {
				s.URLs = append(s.URLs, u.(string))
			}
			s.Username, _ = m["username"].(string)
			if c, ok := m["credential"].(string); ok {
				s.Credential = c
			}
			servers = append(servers, s)
		}
	}

	m := &webrtc.MediaEngine{}
	if err := m.RegisterDefaultCodecs(); err != nil {
		t.Fatal(err)
	}
	var se webrtc.SettingEngine
	se.SetIncludeLoopbackCandidate(true)
	se.SetICEMulticastDNSMode(ice.MulticastDNSModeDisabled)
	pc, err := webrtc.NewAPI(webrtc.WithMediaEngine(m), webrtc.WithSettingEngine(se)).NewPeerConnection(webrtc.Configuration{ICEServers: servers})
	if err != nil {
		t.Fatal(err)
	}
	v := &viewerPC{
		t: t, r: r, pc: pc, sid: sid, channels: map[string]*webrtc.DataChannel{}, ended: make(chan rdeskv1.SessionEndReason, 4),
		fileCh: make(chan *rdeskv1.FileMessage, 4096), clipCh: make(chan *rdeskv1.ClipboardMessage, 64), ctrlCh: make(chan *rdeskv1.ControlMessage, 256),
	}
	t.Cleanup(func() { _ = pc.Close() })

	pc.OnTrack(func(track *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
		for {
			p, _, err := track.ReadRTP()
			if err != nil {
				return
			}
			if p.Marker { // the last packet of a frame
				v.frames.Add(1)
			}
		}
	})
	pc.OnDataChannel(func(dc *webrtc.DataChannel) {
		v.mu.Lock()
		v.channels[dc.Label()] = dc
		v.mu.Unlock()
		dc.OnMessage(func(msg webrtc.DataChannelMessage) { v.route(dc.Label(), msg.Data) })
	})

	v.ws = dialViewer(t, r.e, r.session)
	pc.OnICECandidate(func(c *webrtc.ICECandidate) {
		if c == nil {
			return
		}
		init := c.ToJSON()
		cand := &rdeskv1.IceCandidate{Candidate: init.Candidate}
		if init.SDPMid != nil {
			cand.SdpMid = *init.SDPMid
		}
		if init.SDPMLineIndex != nil {
			cand.SdpMlineIndex = uint32(*init.SDPMLineIndex)
		}
		v.sendWS(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Signal{Signal: &rdeskv1.Signal{SessionId: sid, Payload: &rdeskv1.Signal_Candidate{Candidate: cand}}}})
	})
	go v.pump()
	v.ws.join(sid)

	v.waitChannels(10 * time.Second)
	return v
}

func (v *viewerPC) sendWS(f *rdeskv1.ViewerFrame) {
	f.Version = 1
	b, _ := proto.Marshal(f)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = v.ws.c.Write(ctx, 2, b) // best effort: the socket may be gone at the end of a test
}

// pump reads the viewer WebSocket: offers, candidates and the end of the session.
func (v *viewerPC) pump() {
	for {
		_, b, err := v.ws.c.Read(context.Background())
		if err != nil {
			return
		}
		var f rdeskv1.ViewerServerFrame
		if proto.Unmarshal(b, &f) != nil {
			continue
		}
		switch p := f.Payload.(type) {
		case *rdeskv1.ViewerServerFrame_Signal:
			switch s := p.Signal.Payload.(type) {
			case *rdeskv1.Signal_Offer:
				if err := v.pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: s.Offer.Sdp}); err != nil {
					v.t.Errorf("set offer: %v", err)
					return
				}
				ans, err := v.pc.CreateAnswer(nil)
				if err == nil {
					err = v.pc.SetLocalDescription(ans)
				}
				if err != nil {
					v.t.Errorf("answer: %v", err)
					return
				}
				v.sendWS(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_Signal{Signal: &rdeskv1.Signal{
					SessionId: v.sid, Payload: &rdeskv1.Signal_Answer{Answer: &rdeskv1.SdpAnswer{Sdp: ans.SDP}}}}})
			case *rdeskv1.Signal_Candidate:
				mid, idx := s.Candidate.SdpMid, uint16(s.Candidate.SdpMlineIndex) //nolint:gosec // an m-line index is tiny
				_ = v.pc.AddICECandidate(webrtc.ICECandidateInit{Candidate: s.Candidate.Candidate, SDPMid: &mid, SDPMLineIndex: &idx})
			}
		case *rdeskv1.ViewerServerFrame_SessionEnded:
			v.ended <- p.SessionEnded.Reason
		}
	}
}

func (v *viewerPC) route(label string, data []byte) {
	switch label {
	case "cursor":
		v.cursors.Add(1)
	case "file":
		var m rdeskv1.FileMessage
		if proto.Unmarshal(data, &m) == nil {
			v.fileCh <- &m
		}
	case "clipboard":
		var m rdeskv1.ClipboardMessage
		if proto.Unmarshal(data, &m) == nil {
			v.clipCh <- &m
		}
	case "control":
		var m rdeskv1.ControlMessage
		if proto.Unmarshal(data, &m) == nil {
			v.ctrlCh <- &m
		}
	}
}

var wantChannels = []string{"input-motion", "input", "cursor", "clipboard", "file", "control"}

func (v *viewerPC) waitChannels(d time.Duration) {
	v.t.Helper()
	eventually2(v.t, d, "the six DataChannels to open", func() bool {
		v.mu.Lock()
		defer v.mu.Unlock()
		for _, l := range wantChannels {
			dc := v.channels[l]
			if dc == nil || dc.ReadyState() != webrtc.DataChannelStateOpen {
				return false
			}
		}
		return true
	})
}

func eventually2(t testing.TB, d time.Duration, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(d)
	for time.Now().Before(deadline) {
		if cond() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("timed out after %v waiting for %s", d, what)
}

func (v *viewerPC) dc(label string) *webrtc.DataChannel {
	v.mu.Lock()
	defer v.mu.Unlock()
	return v.channels[label]
}

func (v *viewerPC) sendProto(label string, m proto.Message) {
	v.t.Helper()
	b, err := proto.Marshal(m)
	if err != nil {
		v.t.Fatal(err)
	}
	if err := v.dc(label).Send(b); err != nil {
		v.t.Fatalf("send on %s: %v", label, err)
	}
}

func (v *viewerPC) sendFile(m *rdeskv1.FileMessage) { v.sendProto("file", m) }

func (v *viewerPC) nextFile() *rdeskv1.FileMessage {
	v.t.Helper()
	select {
	case m := <-v.fileCh:
		return m
	case <-time.After(10 * time.Second):
		v.t.Fatal("no file message from the agent")
		return nil
	}
}

func (v *viewerPC) end() {
	v.t.Helper()
	res := v.r.e.Do(testkit.Request{Method: "DELETE", Path: "/v1/sessions/" + v.sid, Session: v.r.session})
	if res.Status != http.StatusNoContent {
		v.t.Fatalf("DELETE session: %d %v", res.Status, res.Body)
	}
	_ = v.pc.Close()
}

// upload sends data as transfer id and returns the checksum. It stops after stopAt acknowledged bytes
// (0: send everything) without completing, like a connection that dropped.
func (v *viewerPC) upload(id, name string, data []byte, stopAt int) (offset int, done bool) {
	v.t.Helper()
	v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_UploadStart{UploadStart: &rdeskv1.UploadStart{
		TransferId: id, Name: name, Size: uint64(len(data))}}})
	ready := v.nextFile().GetUploadReady()
	if ready == nil {
		v.t.Fatal("no UploadReady")
	}
	sent, acked := int(ready.Offset), int(ready.Offset) //nolint:gosec // test sizes are small
	const chunk, win = 60 << 10, 16
	for acked < len(data) {
		if stopAt > 0 && acked >= stopAt {
			return acked, false
		}
		for sent < len(data) && sent-acked < win*chunk && (stopAt == 0 || sent < stopAt+win*chunk) {
			end := min(sent+chunk, len(data))
			v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_Chunk{Chunk: &rdeskv1.Chunk{
				TransferId: id, Offset: uint64(sent), Data: data[sent:end]}}}) //nolint:gosec // test sizes are small
			sent = end
		}
		m := v.nextFile()
		if e := m.GetTransferError(); e != nil {
			v.t.Fatalf("upload error %s: %s", e.Code, e.Message)
		}
		if a := m.GetChunkAck(); a != nil && int(a.Offset) > acked { //nolint:gosec // test sizes are small
			acked = int(a.Offset) //nolint:gosec // test sizes are small
		}
	}
	sum := sha256.Sum256(data)
	v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferComplete{TransferComplete: &rdeskv1.TransferComplete{TransferId: id, Sha256: sum[:]}}})
	for {
		m := v.nextFile()
		if e := m.GetTransferError(); e != nil {
			v.t.Fatalf("complete error %s: %s", e.Code, e.Message)
		}
		if c := m.GetTransferComplete(); c != nil {
			if !bytes.Equal(c.Sha256, sum[:]) {
				v.t.Fatal("the agent confirmed another checksum")
			}
			return len(data), true
		}
	}
}

func TestFakeAgentSession(t *testing.T) {
	r := startAgent(t, nil)
	pres := dialViewer(t, r.e, r.session)
	pres.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_SubscribeDevices{SubscribeDevices: &rdeskv1.SubscribeDevices{}}})
	pres.presenceOf(r.id, rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_ONLINE)

	v := r.openSession()

	t.Run("video", func(t *testing.T) {
		eventually2(t, 15*time.Second, "30 RTP frames", func() bool { return v.frames.Load() >= 30 })
	})
	t.Run("the server learns the connection type", func(t *testing.T) {
		eventually2(t, 10*time.Second, "an active session", func() bool {
			return r.e.Do(testkit.Request{Method: "GET", Path: "/v1/sessions/" + v.sid, Session: r.session}).Body["state"] == "active"
		})
	})
	t.Run("input", func(t *testing.T) {
		before := r.agent.Events(0, "input")
		var seq uint64
		if n := len(before); n > 0 {
			seq = before[n-1].Seq
		}
		v.sendProto("input", &rdeskv1.InputEvent{Seq: 1, TsMs: time.Now().UnixMilli(), Event: &rdeskv1.InputEvent_PointerButton{
			PointerButton: &rdeskv1.PointerButton{Button: rdeskv1.PointerButtonType_POINTER_BUTTON_TYPE_LEFT, Down: true, ClickCount: 1, X: 0.5, Y: 0.5}}})
		v.sendProto("input-motion", &rdeskv1.InputEvent{Seq: 2, Event: &rdeskv1.InputEvent_PointerMove{PointerMove: &rdeskv1.PointerMove{X: 0.25, Y: 0.75}}})
		eventually2(t, 5*time.Second, "both input events", func() bool { return len(r.inputEvents(seq)) >= 2 })
		var btn *rdeskv1.InputEvent
		for _, e := range r.inputEvents(seq) {
			if e.Name == "input" {
				btn = &rdeskv1.InputEvent{}
				if err := protoJSON(e.Data, btn); err != nil {
					t.Fatal(err)
				}
			}
		}
		pb := btn.GetPointerButton()
		if pb == nil || pb.X != 0.5 || pb.Y != 0.5 || !pb.Down || pb.Button != rdeskv1.PointerButtonType_POINTER_BUTTON_TYPE_LEFT {
			t.Fatalf("recorded %v", btn)
		}
		data, err := os.ReadFile(filepath.Join(r.stateDir(), "input.jsonl"))
		if err != nil || !bytes.Contains(data, []byte("pointerButton")) {
			t.Fatalf("input.jsonl: %v %q", err, data)
		}
	})
	t.Run("cursor", func(t *testing.T) {
		eventually2(t, 5*time.Second, "cursor states", func() bool { return v.cursors.Load() >= 5 })
	})
	t.Run("clipboard", func(t *testing.T) {
		v.sendProto("clipboard", &rdeskv1.ClipboardMessage{Payload: &rdeskv1.ClipboardMessage_Update{Update: &rdeskv1.ClipboardUpdate{
			Seq: 5, Origin: rdeskv1.ClipboardOrigin_CLIPBOARD_ORIGIN_VIEWER, Items: []*rdeskv1.ClipboardItem{{Mime: "text/plain", Data: []byte("from the laptop")}}}}})
		select {
		case m := <-v.clipCh:
			if m.GetAck().GetSeq() != 5 {
				t.Fatalf("ack %v", m)
			}
		case <-time.After(5 * time.Second):
			t.Fatal("no ack")
		}
		var st map[string]any
		_, b := r.debug("GET", "/debug/state", nil)
		_ = json.Unmarshal(b, &st)
		if cb, _ := json.Marshal(st["clipboard"]); !bytes.Contains(cb, []byte("from the laptop")) {
			t.Fatalf("state: %s", b)
		}
		if code, _ := r.debug("POST", "/debug/clipboard", map[string]string{"text": "from the Mac"}); code != 200 {
			t.Fatalf("debug clipboard: %d", code)
		}
		select {
		case m := <-v.clipCh:
			u := m.GetUpdate()
			if u == nil || u.Origin != rdeskv1.ClipboardOrigin_CLIPBOARD_ORIGIN_AGENT || string(u.Items[0].Data) != "from the Mac" {
				t.Fatalf("update %v", m)
			}
		case <-time.After(5 * time.Second):
			t.Fatal("no clipboard update from the agent")
		}
	})
	t.Run("control", func(t *testing.T) {
		v.sendProto("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_Ping{Ping: &rdeskv1.Ping{TsMs: 42}}})
		v.sendProto("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_SetQuality{SetQuality: &rdeskv1.SetQuality{
			Preset: rdeskv1.QualityPreset_QUALITY_PRESET_SHARP, MaxFps: 60}}})
		v.sendProto("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_ResizeHint{ResizeHint: &rdeskv1.ResizeHint{Width: 1920, Height: 1080, DevicePixelRatio: 2}}})
		if code, _ := r.debug("POST", "/debug/status", map[string]any{"screen_locked": true, "permissions_missing": []string{"accessibility"}}); code != 200 {
			t.Fatalf("debug status: %d", code)
		}
		var pong, locked bool
		deadline := time.After(5 * time.Second)
		for !pong || !locked {
			select {
			case m := <-v.ctrlCh:
				if m.GetPong().GetTsMs() == 42 {
					pong = true
				}
				if s := m.GetAgentStatus(); s != nil && s.ScreenLocked && len(s.PermissionsMissing) == 1 {
					locked = true
				}
			case <-deadline:
				t.Fatalf("pong %v, locked status %v", pong, locked)
			}
		}
		eventually2(t, 3*time.Second, "quality and resize", func() bool {
			return len(r.agent.Events(0, "control")) >= 3
		})
	})
	t.Run("end keeps the device online", func(t *testing.T) {
		v.end()
		pres.presenceOf(r.id, rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_ONLINE) // the session's end is published too
		if got := deviceState(r.e, r.session, r.id); got != "online" {
			t.Fatalf("presence %q after the session", got)
		}
	})
}

func TestFakeAgentUploadResumesAfterAnInterruption(t *testing.T) {
	r := startAgent(t, nil)
	data := make([]byte, 20<<20)
	if _, err := rand.Read(data); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(data)

	v := r.openSession()
	off, done := v.upload("up-20mb", "big.bin", data, 8<<20)
	if done || off < 8<<20 {
		t.Fatalf("expected an interrupted upload, got offset %d done %v", off, done)
	}
	v.end() // the connection drops in the middle

	v2 := r.openSession()
	v2.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_UploadStart{UploadStart: &rdeskv1.UploadStart{
		TransferId: "up-20mb", Name: "big.bin", Size: uint64(len(data))}}})
	ready := v2.nextFile().GetUploadReady()
	if ready == nil || ready.Offset < uint64(off) || //nolint:gosec // test sizes are small
		ready.Offset >= uint64(len(data)) {
		t.Fatalf("resume offset %v (acked before the drop: %d)", ready, off)
	}
	t.Logf("resuming at %d of %d", ready.Offset, len(data))
	// upload() restarts with UploadStart, which the agent answers with the same offset.
	if _, done := v2.upload("up-20mb", "big.bin", data, 0); !done {
		t.Fatal("upload did not complete")
	}

	got, err := os.ReadFile(filepath.Join(r.sandbox, "big.bin"))
	if err != nil {
		t.Fatal(err)
	}
	if sha256.Sum256(got) != sum {
		t.Fatal("SHA-256 of the uploaded file differs")
	}
	if _, err := os.Stat(filepath.Join(r.sandbox, ".up-20mb.part")); !os.IsNotExist(err) {
		t.Fatal("the .part file was not removed")
	}
	v2.end()
}

func TestFakeAgentFilesAndSandbox(t *testing.T) {
	r := startAgent(t, nil)
	payload := make([]byte, 700<<10)
	_, _ = rand.Read(payload)
	if err := os.WriteFile(filepath.Join(r.sandbox, "dl.bin"), payload, 0o600); err != nil {
		t.Fatal(err)
	}
	v := r.openSession()

	v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_ListDir{ListDir: &rdeskv1.ListDir{RequestId: "r1", Path: ""}}})
	l := v.nextFile().GetDirListing()
	if l == nil || len(l.Entries) != 1 || l.Entries[0].Name != "dl.bin" {
		t.Fatalf("listing %v", l)
	}

	// Download from an offset, acknowledging as the viewer would.
	const from = 100_000
	v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_DownloadRequest{DownloadRequest: &rdeskv1.DownloadRequest{TransferId: "d1", Path: "dl.bin", Offset: from}}})
	if s := v.nextFile().GetDownloadStart(); s == nil || s.Size != uint64(len(payload)) {
		t.Fatal("no DownloadStart")
	}
	var got []byte
	for {
		m := v.nextFile()
		if c := m.GetChunk(); c != nil {
			got = append(got, c.Data...)
			v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_ChunkAck{ChunkAck: &rdeskv1.ChunkAck{TransferId: "d1", Offset: uint64(from + len(got))}}})
			continue
		}
		c := m.GetTransferComplete()
		whole := sha256.Sum256(payload)
		if c == nil || !bytes.Equal(c.Sha256, whole[:]) {
			t.Fatalf("download end: %v", m)
		}
		break
	}
	if !bytes.Equal(got, payload[from:]) {
		t.Fatal("downloaded bytes differ")
	}

	// Paths that leave the sandbox are refused.
	outside := filepath.Join(filepath.Dir(r.sandbox), "outside.txt")
	if err := os.WriteFile(outside, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{"../outside.txt", outside, "a/../../outside.txt"} {
		v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_DownloadRequest{DownloadRequest: &rdeskv1.DownloadRequest{TransferId: "evil", Path: p}}})
		if e := v.nextFile().GetTransferError(); e == nil || e.Code != "permission_denied" {
			t.Errorf("download of %q: %v", p, e)
		}
	}
	v.sendFile(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_UploadStart{UploadStart: &rdeskv1.UploadStart{TransferId: "evil2", Name: "x.txt", Size: 1, DestDir: ".."}}})
	if e := v.nextFile().GetTransferError(); e == nil || e.Code != "permission_denied" {
		t.Errorf("upload outside: %v", e)
	}
	if _, err := os.Stat(filepath.Join(filepath.Dir(r.sandbox), "x.txt")); err == nil {
		t.Fatal("a file was written outside the sandbox")
	}
	v.end()
}

func TestFakeAgentRevoked(t *testing.T) {
	r := startAgent(t, nil)
	v := r.openSession()
	_ = v
	start := time.Now()
	if _, err := r.e.Services.Devices.Revoke(context.Background(), r.u.OrgID, r.id, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-r.done:
		if !errors.Is(err, fakeagent.ErrRevoked) {
			t.Fatalf("Run returned %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the agent kept running after the revoke")
	}
	if d := time.Since(start); d > 2*time.Second {
		t.Fatalf("took %v", d)
	}
	eventually2(t, 5*time.Second, "offline", func() bool { return deviceState(r.e, r.session, r.id) == "offline" })
	// The agent's session is over, and the device cannot be used again.
	select {
	case reason := <-v.ended:
		if reason != rdeskv1.SessionEndReason_SESSION_END_REASON_DEVICE_REVOKED {
			t.Fatalf("reason %v", reason)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the viewer was not told")
	}
	if res := createSession(r.e, r.session, r.id); res.Status == http.StatusCreated {
		t.Fatalf("a session was created on a revoked device: %v", res.Body)
	}
}

func TestFakeAgentSimulateSleep(t *testing.T) {
	r := startAgent(t, func(c *fakeagent.Config) { c.SimulateSleep, c.SleepFor = true, 2*time.Second })
	pres := dialViewer(t, r.e, r.session)
	pres.send(&rdeskv1.ViewerFrame{Payload: &rdeskv1.ViewerFrame_SubscribeDevices{SubscribeDevices: &rdeskv1.SubscribeDevices{}}})
	pres.presenceOf(r.id, rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_SLEEP)
	if got := deviceState(r.e, r.session, r.id); got != "sleep" {
		t.Fatalf("presence %q while asleep", got)
	}
	pres.presenceOf(r.id, rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_ONLINE) // wakes up and reconnects
}

func TestFakeAgentDropReconnects(t *testing.T) {
	r := startAgent(t, nil)
	if code, _ := r.debug("POST", "/debug/drop?seconds=1", nil); code != 200 {
		t.Fatalf("drop: %d", code)
	}
	eventually2(t, 5*time.Second, "offline", func() bool { return deviceState(r.e, r.session, r.id) == "offline" })
	eventually2(t, 10*time.Second, "online again", func() bool { return deviceState(r.e, r.session, r.id) == "online" })
	var st map[string]any
	_, b := r.debug("GET", "/debug/state", nil)
	_ = json.Unmarshal(b, &st)
	if st["drops"].(float64) != 1 || st["connected"] != true {
		t.Fatalf("state %s", b)
	}
}

func TestFakeAgentKeepsItsIdentityAcrossRuns(t *testing.T) {
	r := startAgent(t, nil)
	first := r.id
	r.stop()
	for range r.done { // waits until Run has ended (the channel is closed)
	}
	cfg := fakeagent.Config{Server: r.e.Server.URL, StateDir: r.stateDir(), Sandbox: r.sandbox, DebugAddr: "127.0.0.1:0", Logger: quietLogger()}
	a, err := fakeagent.New(cfg) // no token: it must authenticate with the saved key
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go func() { _ = a.Run(ctx) }()
	select {
	case <-a.Authenticated():
	case <-time.After(5 * time.Second):
		t.Fatal("no authentication with the saved identity")
	}
	if a.DeviceID() != first {
		t.Fatalf("device id changed: %s -> %s", first, a.DeviceID())
	}
}
