package gateway

import (
	"context"
	"errors"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/wsx"
	remotesvc "github.com/quocthinhlk/rdesk/server/internal/remote/service"
)

// touchEvery bounds how often last_seen_at is written.
const touchEvery = time.Minute

// agentConn is the WebSocket of one agent.
type agentConn struct {
	*conn
	org    uuid.UUID
	device uuid.UUID

	authed       atomic.Bool
	authDeadline atomic.Int64 // unix nano, by the gateway's clock
	sleeping     atomic.Bool  // the last StateUpdate was WILL_SLEEP
	// accessExpires is when the device's token runs out, unix nano; 0: never (ADR-0016).
	accessExpires atomic.Int64
	finishOnce    sync.Once
	lastTouch     time.Time // handler goroutine only
}

func (a *agentConn) sendServer(corr uint64, set func(f *rdeskv1.ServerFrame)) bool {
	f := &rdeskv1.ServerFrame{Version: ProtocolVersion, MsgId: a.nextMsgID(), CorrelationId: corr, TsUnixMs: a.clock.Now().UnixMilli()}
	set(f)
	return a.Send(marshal(f))
}

func (a *agentConn) sendError(corr uint64, code, msg string) {
	a.sendServer(corr, func(f *rdeskv1.ServerFrame) {
		f.Payload = &rdeskv1.ServerFrame_Error{Error: &rdeskv1.ErrorInfo{Code: code, Message: msg}}
	})
}

// agentHub tracks agent sockets: the authenticated one per device, and those still proving who they are.
type agentHub struct {
	mu       sync.Mutex
	byDevice map[uuid.UUID]*agentConn
	pending  map[*agentConn]struct{}
}

func (h *agentHub) addPending(a *agentConn) {
	h.mu.Lock()
	h.pending[a] = struct{}{}
	h.mu.Unlock()
}

// promote makes a the connection of its device and returns the one it replaced, if any.
func (h *agentHub) promote(a *agentConn) *agentConn {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.pending, a)
	old := h.byDevice[a.device]
	h.byDevice[a.device] = a
	return old
}

// remove forgets a and reports whether it was the current connection of its device.
func (h *agentHub) remove(a *agentConn) (current bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.pending, a)
	if h.byDevice[a.device] == a {
		delete(h.byDevice, a.device)
		return true
	}
	return false
}

func (h *agentHub) get(device uuid.UUID) *agentConn {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.byDevice[device]
}

func (h *agentHub) snapshot() []*agentConn {
	h.mu.Lock()
	defer h.mu.Unlock()
	out := make([]*agentConn, 0, len(h.byDevice)+len(h.pending))
	for a := range h.pending {
		out = append(out, a)
	}
	for _, a := range h.byDevice {
		out = append(out, a)
	}
	return out
}

func (h *agentHub) all() []*agentConn { return h.snapshot() }

// agentFinish is the end of an agent connection, whichever way it ends; it runs once.
func (g *Gateway) agentFinish(a *agentConn) {
	a.finishOnce.Do(func() {
		current := g.agents.remove(a)
		if !a.authed.Load() {
			return
		}
		if g.metrics != nil {
			g.metrics.AgentsConnected.Dec()
		}
		if current {
			ctx := context.WithoutCancel(a.ctx)
			g.tracker.Gone(ctx, a.org, a.device, a.sleeping.Load())
			g.sessions.AgentGone(a.device)
		}
	})
}

// serveAgentWS is GET /v1/agent/ws.
func (g *Gateway) serveAgentWS(w http.ResponseWriter, r *http.Request) {
	// The agent is not a browser and sends no Origin; a request that has one must match.
	ws, err := wsx.Accept(w, r, wsx.AcceptOptions{PublicOrigin: g.cfg.PublicOrigin})
	if err != nil {
		return
	}
	ac := &agentConn{}
	ac.conn = newConn(r.Context(), ws, g.clock, g.log.With("endpoint", "agent"), "agent", g.cfg.SendQueue, g.newLimiter(), g.closedMetric("agent"))
	ac.authDeadline.Store(g.clock.Now().Add(g.cfg.AuthTimeout).UnixNano())
	g.agents.addPending(ac)
	defer func() { //nolint:contextcheck // cleanup and logging outlive the connection context
		g.agentFinish(ac)
		ac.finish()
	}()
	g.serveAgent(ac) //nolint:contextcheck // cleanup and logging outlive the connection context
}

func (g *Gateway) readAgent(a *agentConn) (*rdeskv1.AgentFrame, error) {
	data, err := a.readFrame()
	if err != nil {
		return nil, err
	}
	var f rdeskv1.AgentFrame
	if err := proto.Unmarshal(data, &f); err != nil {
		a.CloseWith(badRequest, "malformed frame")
		return nil, errBadFrame
	}
	if f.Version != ProtocolVersion {
		a.sendError(f.MsgId, "version_unsupported", "Unsupported protocol version.")
		a.CloseWith(badRequest, "unsupported version")
		return nil, errBadFrame
	}
	return &f, nil
}

func (g *Gateway) serveAgent(a *agentConn) {
	if !g.authenticateAgent(a) {
		return
	}
	for {
		f, err := g.readAgent(a)
		if err != nil {
			return
		}
		g.touchAgent(a)
		if !g.handleAgentFrame(a, f) {
			return
		}
	}
}

// authenticateAgent runs Hello, AuthChallenge, AuthResponse (docs/PROTOCOL.md 2.2). Any frame out of
// order closes with 4400, a wrong answer with 4401, a device that may not connect with 4403.
func (g *Gateway) authenticateAgent(a *agentConn) bool {
	ctx := a.ctx
	f, err := g.readAgent(a)
	if err != nil {
		return false
	}
	hello := f.GetHello()
	if hello == nil {
		a.CloseWith(badRequest, "expected Hello")
		return false
	}
	device, err := uuid.Parse(hello.DeviceId)
	if err != nil {
		a.CloseWith(badRequest, "bad device_id")
		return false
	}
	ch, err := g.devices.IssueChallenge(ctx, device)
	if err != nil {
		a.CloseWith(rateLimited, "busy")
		return false
	}
	a.authDeadline.Store(g.clock.Now().Add(g.cfg.AuthTimeout).UnixNano())
	a.sendServer(f.MsgId, func(sf *rdeskv1.ServerFrame) {
		sf.Payload = &rdeskv1.ServerFrame_AuthChallenge{AuthChallenge: &rdeskv1.AuthChallenge{Nonce: ch.Nonce, ServerTimeMs: g.clock.Now().UnixMilli()}}
	})

	f, err = g.readAgent(a)
	if err != nil {
		return false
	}
	resp := f.GetAuthResponse()
	if resp == nil {
		a.CloseWith(badRequest, "expected AuthResponse")
		return false
	}
	auth, err := g.devices.Verify(ctx, device, ch.Nonce, resp.Signature)
	switch {
	case err == nil:
	case errors.Is(err, devicessvc.ErrAuthFailed):
		a.CloseWith(unauthenticated, "authentication failed")
		return false
	case errors.Is(err, devicessvc.ErrDeviceRevoked):
		a.sendServer(f.MsgId, func(sf *rdeskv1.ServerFrame) { sf.Payload = &rdeskv1.ServerFrame_Revoked{Revoked: &rdeskv1.Revoked{}} })
		a.CloseWith(forbidden, "device revoked")
		return false
	case apperr.IsKind(err, apperr.KindForbidden):
		a.CloseWith(forbidden, "device not active")
		return false
	default:
		g.log.ErrorContext(ctx, "agent authentication", "error", err)
		a.CloseWith(internalError, "internal error")
		return false
	}

	a.org, a.device = auth.Device.OrgID, auth.Device.ID
	if t := auth.Device.AccessExpiresAt; t != nil {
		a.accessExpires.Store(t.UnixNano())
	}
	a.authed.Store(true)
	if g.metrics != nil {
		g.metrics.AgentsConnected.Inc()
	}
	if old := g.agents.promote(a); old != nil {
		old.CloseWith(wsxReplaced, "replaced by a newer connection")
	}
	if err := g.devices.Touch(ctx, a.org, a.device, hello.AgentVersion, hello.OsVersion); err != nil {
		g.log.WarnContext(ctx, "touch device", "error", err)
	}
	a.lastTouch = g.clock.Now()
	a.sendServer(f.MsgId, func(sf *rdeskv1.ServerFrame) {
		sf.Payload = &rdeskv1.ServerFrame_AuthOk{AuthOk: &rdeskv1.AuthOk{
			HeartbeatIntervalS: uint32(g.cfg.AgentHeartbeat / time.Second), //nolint:gosec // a few seconds
			DeviceName:         auth.Device.Name,
		}}
	})
	g.tracker.Online(ctx, a.org, a.device)
	g.sessions.AgentBack(a.device)
	return true
}

// touchAgent records that the agent is alive, and writes last_seen_at at most once a minute.
func (g *Gateway) touchAgent(a *agentConn) {
	ctx := a.ctx
	g.tracker.Seen(ctx, a.org, a.device)
	if now := g.clock.Now(); now.Sub(a.lastTouch) >= touchEvery {
		a.lastTouch = now
		if err := g.devices.Touch(ctx, a.org, a.device, "", ""); err != nil {
			g.log.WarnContext(ctx, "touch device", "error", err)
		}
	}
}

func sessionID(s string) (uuid.UUID, bool) {
	id, err := uuid.Parse(s)
	return id, err == nil
}

// handleAgentFrame reports false when the connection must end.
func (g *Gateway) handleAgentFrame(a *agentConn, f *rdeskv1.AgentFrame) bool {
	ctx := a.ctx
	reply := func(err error, corr uint64) {
		if err == nil {
			return
		}
		if e, ok := apperr.As(err); ok && e.Kind != apperr.KindInternal {
			a.sendError(corr, e.Code, e.Detail)
			return
		}
		g.log.ErrorContext(ctx, "agent frame", "error", err)
		a.sendError(corr, "internal", "")
	}
	switch p := f.Payload.(type) {
	case *rdeskv1.AgentFrame_Heartbeat:
	case *rdeskv1.AgentFrame_StateUpdate:
		a.sleeping.Store(p.StateUpdate.GetState() == rdeskv1.AgentState_AGENT_STATE_WILL_SLEEP)
	case *rdeskv1.AgentFrame_SessionAccept:
		id, ok := sessionID(p.SessionAccept.GetSessionId())
		if !ok {
			reply(remotesvc.ErrNotJoinable, f.MsgId)
			break
		}
		conn, err := g.sessions.AgentAccept(ctx, a.device, id)
		reply(err, f.MsgId)
		if err == nil && conn != "" {
			if vc := g.viewers.get(conn); vc != nil {
				vc.sendServer(f.MsgId, func(vf *rdeskv1.ViewerServerFrame) {
					vf.Payload = &rdeskv1.ViewerServerFrame_SessionReady{SessionReady: &rdeskv1.SessionReady{SessionId: id.String()}}
				})
			}
		}
	case *rdeskv1.AgentFrame_SessionReject:
		id, ok := sessionID(p.SessionReject.GetSessionId())
		if !ok {
			reply(remotesvc.ErrNotJoinable, f.MsgId)
			break
		}
		reply(g.sessions.AgentEnd(ctx, a.device, id, rdeskv1.SessionEndReason_SESSION_END_REASON_ERROR,
			"rejected:"+p.SessionReject.GetReason().String()), f.MsgId)
	case *rdeskv1.AgentFrame_SessionConnected:
		id, ok := sessionID(p.SessionConnected.GetSessionId())
		if !ok {
			reply(remotesvc.ErrNotJoinable, f.MsgId)
			break
		}
		reply(g.sessions.AgentConnected(ctx, a.device, id, p.SessionConnected.GetConnectionType()), f.MsgId)
	case *rdeskv1.AgentFrame_SessionEnd:
		id, ok := sessionID(p.SessionEnd.GetSessionId())
		if !ok {
			reply(remotesvc.ErrNotJoinable, f.MsgId)
			break
		}
		reply(g.sessions.AgentEnd(ctx, a.device, id, p.SessionEnd.GetReason(), ""), f.MsgId)
	case *rdeskv1.AgentFrame_Signal:
		g.relayAgentSignal(a, f.MsgId, p.Signal)
	case *rdeskv1.AgentFrame_ActionAudit:
		// Not recorded yet (docs/BACKLOG.md).
	default: // Hello, AuthResponse after authentication, or an empty frame
		a.CloseWith(badRequest, "unexpected frame")
		return false
	}
	return true
}

// relayAgentSignal forwards a signal to the viewer that owns the session, if the session is the
// agent's own and has been accepted.
func (g *Gateway) relayAgentSignal(a *agentConn, corr uint64, sig *rdeskv1.Signal) {
	id, ok := sessionID(sig.GetSessionId())
	route, live := g.sessions.RouteOf(id)
	if !ok || !live || route.DeviceID != a.device || route.OrgID != a.org || route.ViewerConn == "" ||
		(route.State != remotesvc.StateConnecting && route.State != remotesvc.StateActive) {
		a.sendError(corr, "session_not_joinable", "No such session for this device.")
		return
	}
	vc := g.viewers.get(route.ViewerConn)
	if vc == nil {
		return // the viewer is reconnecting; its ICE restart will repeat what matters
	}
	g.debugSignal("agent->viewer", sig)
	vc.sendServer(corr, func(vf *rdeskv1.ViewerServerFrame) { vf.Payload = &rdeskv1.ViewerServerFrame_Signal{Signal: sig} })
}

// debugSignal logs what kind of signal moved, never its content: an SDP describes the network of
// the machine, and the rule of CLAUDE.md §7.3 is to log nothing we do not need.
func (g *Gateway) debugSignal(dir string, sig *rdeskv1.Signal) {
	if !g.log.Enabled(context.Background(), -4) { // slog.LevelDebug
		return
	}
	kind := "unknown"
	switch sig.Payload.(type) {
	case *rdeskv1.Signal_Offer:
		kind = "offer"
	case *rdeskv1.Signal_Answer:
		kind = "answer"
	case *rdeskv1.Signal_Candidate:
		kind = "candidate"
	case *rdeskv1.Signal_IceRestartRequest:
		kind = "ice_restart_request"
	}
	g.log.Debug("signal", "dir", dir, "kind", kind, "bytes", proto.Size(sig))
}
