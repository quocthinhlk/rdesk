package fakeagent

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

// AgentVersion is what the fake agent reports at enrollment.
const AgentVersion = "0.0.0-fake"

// ErrRevoked is returned by Run when the server revoked the device; the agent does not reconnect.
var ErrRevoked = errors.New("device revoked")

const (
	closeForbidden = websocket.StatusCode(4403)
	maxBackoff     = 10 * time.Second
	minBackoff     = 500 * time.Millisecond
	wsReadLimit    = 128 << 10
)

// Config is the configuration of the fake agent.
type Config struct {
	// Server is the base URL, for example http://localhost:8080.
	Server string
	// Token enrolls the device on the first run; later runs use the saved key.
	Token string
	// StateDir holds the device key, the device id and the input log.
	StateDir string
	// Sandbox is the only directory the file channel can touch.
	Sandbox string
	// DebugAddr is the listen address of the debug HTTP server; it must be a loopback address.
	// Empty disables it.
	DebugAddr string
	// SimulateSleep sends WILL_SLEEP once after the first connection, disconnects for SleepFor, then
	// wakes up (DID_WAKE).
	SimulateSleep bool
	SleepFor      time.Duration
	DeviceName    string
	Logger        *slog.Logger
}

// Agent is a running fake agent.
type Agent struct {
	cfg  Config
	log  *slog.Logger
	http *http.Client
	ev   *eventLog

	files *fileService
	debug net.Listener

	id        atomic.Pointer[identity]
	connected atomic.Bool
	authed    chan struct{} // closed after the first successful authentication
	authOnce  sync.Once

	mu         sync.Mutex
	ws         *websocket.Conn
	sess       *session
	pauseUntil time.Time // no connection attempts before this time (drop, sleep)
	sleeping   bool      // the next connection is a wake-up
	slept      bool      // SimulateSleep already ran
	msgID      atomic.Uint64
	base       context.Context // the context of Run; frames sent outside a handler use it

	// state shown by /debug/state and driven by /debug/status
	statusMu    sync.Mutex
	status      *rdeskv1.AgentStatus
	clipboard   *rdeskv1.ClipboardUpdate // the last update received from the viewer
	quality     *rdeskv1.SetQuality
	resize      *rdeskv1.ResizeHint
	clipboardTx atomic.Uint64
	drops       atomic.Int64
}

// New validates cfg and prepares the agent. Nothing connects until Run.
func New(cfg Config) (*Agent, error) {
	if cfg.Server == "" || cfg.StateDir == "" || cfg.Sandbox == "" {
		return nil, errors.New("server, state dir and sandbox are required")
	}
	if cfg.Logger == nil {
		cfg.Logger = slog.New(slog.NewTextHandler(os.Stderr, nil))
	}
	if cfg.DeviceName == "" {
		cfg.DeviceName = "fakeagent"
	}
	if cfg.SleepFor <= 0 {
		cfg.SleepFor = 5 * time.Second
	}
	if err := os.MkdirAll(cfg.StateDir, 0o700); err != nil {
		return nil, fmt.Errorf("create state dir: %w", err)
	}
	fs, err := newFileService(cfg.Sandbox)
	if err != nil {
		return nil, err
	}
	ev, err := newEventLog(filepath.Join(cfg.StateDir, "input.jsonl"))
	if err != nil {
		return nil, fmt.Errorf("open input log: %w", err)
	}
	a := &Agent{
		base: context.Background(), cfg: cfg, log: cfg.Logger.With("component", "fakeagent"), http: &http.Client{Timeout: 15 * time.Second},
		ev: ev, files: fs, authed: make(chan struct{}),
		status: &rdeskv1.AgentStatus{},
	}
	if cfg.DebugAddr != "" {
		if a.debug, err = listenLoopback(cfg.DebugAddr); err != nil {
			return nil, err
		}
	}
	return a, nil
}

// Close releases the debug listener and the input log. Run does this itself when it ends.
func (a *Agent) Close() {
	if a.debug != nil {
		_ = a.debug.Close()
	}
	a.ev.close()
}

// DeviceID returns the device id once enrolled (uuid.Nil before).
func (a *Agent) DeviceID() uuid.UUID {
	if id := a.id.Load(); id != nil {
		return id.DeviceID
	}
	return uuid.Nil
}

// Authenticated is closed after the first successful authentication.
func (a *Agent) Authenticated() <-chan struct{} { return a.authed }

// DebugURL returns the base URL of the debug server, or "" when disabled.
func (a *Agent) DebugURL() string {
	if a.debug == nil {
		return ""
	}
	return "http://" + a.debug.Addr().String()
}

// Events returns the events after seq (optionally of one kind).
func (a *Agent) Events(seq uint64, kind string) []Event { return a.ev.since(seq, kind) }

// Sleep sends WILL_SLEEP, drops the connection and stays away for d, like a Mac going to sleep.
func (a *Agent) Sleep(d time.Duration) {
	a.mu.Lock()
	a.sleeping = true
	a.pauseUntil = time.Now().Add(d)
	a.mu.Unlock()
	a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_StateUpdate{StateUpdate: &rdeskv1.StateUpdate{
		State: rdeskv1.AgentState_AGENT_STATE_WILL_SLEEP}}})
	a.ev.add("ws", "sleep", map[string]any{"seconds": d.Seconds()})
	time.Sleep(100 * time.Millisecond) // let the frame leave before the socket closes
	a.disconnect()
}

// Drop closes the connection and does not reconnect for d.
func (a *Agent) Drop(d time.Duration) {
	a.mu.Lock()
	a.pauseUntil = time.Now().Add(d)
	a.mu.Unlock()
	a.drops.Add(1)
	a.ev.add("ws", "drop", map[string]any{"seconds": d.Seconds()})
	a.disconnect()
}

func (a *Agent) disconnect() {
	a.mu.Lock()
	ws := a.ws
	a.mu.Unlock()
	if ws != nil {
		_ = ws.Close(websocket.StatusGoingAway, "simulated")
	}
}

// Run enrolls if needed, then stays connected until ctx ends or the device is revoked.
func (a *Agent) Run(ctx context.Context) error {
	a.base = ctx
	defer a.Close()
	if a.debug != nil {
		stop := a.serveDebug(ctx)
		defer stop()
	}
	id, err := a.ensureIdentity(ctx)
	if err != nil {
		return err
	}
	a.id.Store(id)

	backoff := minBackoff
	for {
		if err := a.waitPause(ctx); err != nil {
			return nil //nolint:nilerr // shutting down
		}
		authed, err := a.connectOnce(ctx, id)
		switch {
		case errors.Is(err, ErrRevoked):
			a.closeSession(rdeskv1.SessionEndReason_SESSION_END_REASON_DEVICE_REVOKED, false)
			return ErrRevoked
		case ctx.Err() != nil:
			a.closeSession(rdeskv1.SessionEndReason_SESSION_END_REASON_UNSPECIFIED, false)
			return nil
		}
		if authed {
			backoff = minBackoff
		}
		a.log.InfoContext(ctx, "disconnected", "error", err, "retry_in", backoff.String())
		select {
		case <-ctx.Done():
			return nil
		case <-time.After(backoff):
		}
		backoff = min(backoff*2, maxBackoff)
	}
}

func (a *Agent) waitPause(ctx context.Context) error {
	for {
		a.mu.Lock()
		d := time.Until(a.pauseUntil)
		a.mu.Unlock()
		if d <= 0 {
			return nil
		}
		select {
		case <-ctx.Done():
			return ctx.Err() //nolint:wrapcheck // only tested for nil
		case <-time.After(d):
		}
	}
}

func wsURL(server string) (string, error) {
	u, err := url.Parse(server)
	if err != nil {
		return "", fmt.Errorf("parse server URL: %w", err)
	}
	switch u.Scheme {
	case "http":
		u.Scheme = "ws"
	case "https":
		u.Scheme = "wss"
	default:
		return "", fmt.Errorf("server URL must be http or https, got %q", u.Scheme)
	}
	u.Path = strings.TrimRight(u.Path, "/") + "/v1/agent/ws"
	return u.String(), nil
}

// frame stamps and marshals an agent frame.
func (a *Agent) frame(f *rdeskv1.AgentFrame) ([]byte, error) {
	f.Version = 1
	f.MsgId = a.msgID.Add(1)
	f.TsUnixMs = time.Now().UnixMilli()
	b, err := proto.Marshal(f)
	if err != nil {
		return nil, fmt.Errorf("marshal: %w", err)
	}
	return b, nil
}

// send writes a frame on the current connection; it reports false when there is none.
func (a *Agent) send(f *rdeskv1.AgentFrame) bool {
	a.mu.Lock()
	ws := a.ws
	a.mu.Unlock()
	if ws == nil {
		return false
	}
	return a.write(a.base, ws, f) == nil
}

func (a *Agent) write(ctx context.Context, ws *websocket.Conn, f *rdeskv1.AgentFrame) error {
	b, err := a.frame(f)
	if err != nil {
		return fmt.Errorf("marshal frame: %w", err)
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := ws.Write(ctx, websocket.MessageBinary, b); err != nil {
		return fmt.Errorf("write frame: %w", err)
	}
	return nil
}

func (a *Agent) read(ctx context.Context, ws *websocket.Conn) (*rdeskv1.ServerFrame, error) {
	_, b, err := ws.Read(ctx)
	if err != nil {
		return nil, fmt.Errorf("read frame: %w", err)
	}
	var f rdeskv1.ServerFrame
	if err := proto.Unmarshal(b, &f); err != nil {
		return nil, fmt.Errorf("decode frame: %w", err)
	}
	return &f, nil
}

// connectOnce runs one connection from dial to close. authed tells whether authentication succeeded.
func (a *Agent) connectOnce(ctx context.Context, id *identity) (authed bool, err error) {
	target, err := wsURL(a.cfg.Server)
	if err != nil {
		return false, err
	}
	dctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	ws, res, err := websocket.Dial(dctx, target, nil)
	cancel()
	if res != nil && res.Body != nil {
		_ = res.Body.Close()
	}
	if err != nil {
		return false, fmt.Errorf("dial: %w", err)
	}
	ws.SetReadLimit(wsReadLimit)
	defer func() { _ = ws.CloseNow() }()

	cctx, stop := context.WithCancel(ctx)
	defer stop()

	if err := a.write(cctx, ws, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Hello{Hello: &rdeskv1.Hello{
		DeviceId: id.DeviceID.String(), AgentVersion: AgentVersion, OsVersion: "26.0 (fakeagent)"}}}); err != nil {
		return false, err
	}
	hb, err := a.authenticate(cctx, ws, id)
	if err != nil {
		return false, err
	}

	a.mu.Lock()
	a.ws = ws
	wake := a.sleeping
	a.sleeping = false
	a.mu.Unlock()
	a.connected.Store(true)
	a.authOnce.Do(func() { close(a.authed) })
	a.ev.add("ws", "authenticated", nil)
	defer func() {
		a.connected.Store(false)
		a.mu.Lock()
		if a.ws == ws {
			a.ws = nil
		}
		a.mu.Unlock()
	}()

	state := rdeskv1.AgentState_AGENT_STATE_ACTIVE
	if wake {
		state = rdeskv1.AgentState_AGENT_STATE_DID_WAKE
	}
	a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_StateUpdate{StateUpdate: &rdeskv1.StateUpdate{State: state}}})
	go a.heartbeat(cctx, ws, hb)
	a.maybeSimulateSleep(cctx)

	for {
		f, err := a.read(cctx, ws)
		if err != nil {
			return true, err
		}
		if err := a.handle(cctx, f); err != nil {
			return true, err
		}
	}
}

func (a *Agent) maybeSimulateSleep(ctx context.Context) {
	a.mu.Lock()
	run := a.cfg.SimulateSleep && !a.slept
	a.slept = true
	a.mu.Unlock()
	if !run {
		return
	}
	go func() {
		select {
		case <-ctx.Done():
		case <-time.After(time.Second):
			a.Sleep(a.cfg.SleepFor)
		}
	}()
}

// authenticate answers the challenge and returns the heartbeat interval.
func (a *Agent) authenticate(ctx context.Context, ws *websocket.Conn, id *identity) (time.Duration, error) {
	f, err := a.read(ctx, ws)
	if err != nil {
		return 0, a.authFailure(err)
	}
	ch := f.GetAuthChallenge()
	if ch == nil {
		return 0, a.authFailure(fmt.Errorf("expected AuthChallenge, got %T", f.GetPayload()))
	}
	sig, err := id.sign(ch.Nonce)
	if err != nil {
		return 0, err
	}
	if err := a.write(ctx, ws, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_AuthResponse{AuthResponse: &rdeskv1.AuthResponse{Signature: sig}}}); err != nil {
		return 0, err
	}
	f, err = a.read(ctx, ws)
	if err == nil && f.GetRevoked() != nil {
		return 0, ErrRevoked
	}
	if err != nil {
		return 0, a.authFailure(err)
	}
	ok := f.GetAuthOk()
	if ok == nil {
		return 0, a.authFailure(fmt.Errorf("expected AuthOk, got %T", f.GetPayload()))
	}
	hb := time.Duration(ok.HeartbeatIntervalS) * time.Second
	if hb <= 0 {
		hb = 20 * time.Second
	}
	return hb, nil
}

// authFailure keeps the close code in the error so the log says why the server refused.
func (a *Agent) authFailure(err error) error {
	if code := websocket.CloseStatus(err); code != -1 {
		return fmt.Errorf("authentication refused (close %d): %w", code, err)
	}
	return fmt.Errorf("authentication: %w", err)
}

func (a *Agent) heartbeat(ctx context.Context, ws *websocket.Conn, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if a.write(ctx, ws, &rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Heartbeat{Heartbeat: &rdeskv1.Heartbeat{}}}) != nil {
				return
			}
		}
	}
}

// handle processes one server frame.
func (a *Agent) handle(ctx context.Context, f *rdeskv1.ServerFrame) error {
	switch p := f.Payload.(type) {
	case *rdeskv1.ServerFrame_Revoked:
		return ErrRevoked
	case *rdeskv1.ServerFrame_SessionRequest:
		a.onSessionRequest(ctx, p.SessionRequest)
	case *rdeskv1.ServerFrame_SessionEnd:
		a.ev.add("session", "ended_by_server", p.SessionEnd)
		a.closeSession(p.SessionEnd.Reason, false)
	case *rdeskv1.ServerFrame_Signal:
		a.onSignal(p.Signal)
	case *rdeskv1.ServerFrame_Error:
		a.log.WarnContext(ctx, "server error", "code", p.Error.Code)
	}
	return nil
}
