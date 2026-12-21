package gateway

import (
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/presence"
	"github.com/quocthinhlk/rdesk/server/internal/platform/wsx"
	remotesvc "github.com/quocthinhlk/rdesk/server/internal/remote/service"
)

// viewerConn is one authenticated viewer WebSocket. A user may have several (tabs); a session
// belongs to the one that sent its SessionJoin.
type viewerConn struct {
	*conn
	id        string
	principal authz.Principal
	token     string
	lastAuth  atomic.Int64
	// subscribed is touched by the handler goroutine only.
	subscribed bool
	finishOnce sync.Once
}

func (v *viewerConn) sendServer(corr uint64, set func(f *rdeskv1.ViewerServerFrame)) bool {
	f := &rdeskv1.ViewerServerFrame{Version: ProtocolVersion, MsgId: v.nextMsgID(), CorrelationId: corr, TsUnixMs: v.clock.Now().UnixMilli()}
	set(f)
	return v.Send(marshal(f))
}

func (v *viewerConn) sendError(corr uint64, code, msg string) {
	v.sendServer(corr, func(f *rdeskv1.ViewerServerFrame) {
		f.Payload = &rdeskv1.ViewerServerFrame_Error{Error: &rdeskv1.ErrorInfo{Code: code, Message: msg}}
	})
}

type viewerHub struct {
	mu   sync.Mutex
	byID map[string]*viewerConn
}

func (h *viewerHub) add(v *viewerConn) {
	h.mu.Lock()
	h.byID[v.id] = v
	h.mu.Unlock()
}

func (h *viewerHub) remove(v *viewerConn) {
	h.mu.Lock()
	delete(h.byID, v.id)
	h.mu.Unlock()
}

func (h *viewerHub) get(id string) *viewerConn {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.byID[id]
}

func (h *viewerHub) all() []*viewerConn {
	h.mu.Lock()
	defer h.mu.Unlock()
	out := make([]*viewerConn, 0, len(h.byID))
	for _, v := range h.byID {
		out = append(out, v)
	}
	return out
}

// viewerFinish ends a viewer connection: the sessions it owned start their grace period.
func (g *Gateway) viewerFinish(v *viewerConn) {
	v.finishOnce.Do(func() {
		g.viewers.remove(v)
		if g.metrics != nil {
			g.metrics.ViewersConnected.Dec()
		}
		for _, sid := range g.sessions.ViewerSessions(v.id) {
			g.sessions.ViewerGone(sid, v.id)
		}
	})
}

// serveViewerWS is GET /v1/viewer/ws. The Origin must match (CLAUDE.md §7.8) and the cookie must
// belong to a session that passed the second factor.
func (g *Gateway) serveViewerWS(w http.ResponseWriter, r *http.Request) {
	ws, err := wsx.Accept(w, r, wsx.AcceptOptions{PublicOrigin: g.cfg.PublicOrigin, RequireOrigin: true})
	if err != nil {
		return
	}
	vc := &viewerConn{id: uuid.NewString()}
	vc.conn = newConn(r.Context(), ws, g.clock, g.log.With("endpoint", "viewer"), "viewer", g.cfg.SendQueue, g.newLimiter(), g.closedMetric("viewer"))
	defer func() {
		g.viewerFinish(vc)
		vc.finish()
	}()

	c, err := r.Cookie(g.cfg.CookieName)
	if err != nil {
		vc.CloseWith(unauthenticated, "not signed in")
		return
	}
	p, err := g.auth.Authenticate(r.Context(), c.Value)
	if err != nil || !p.MFAPassed {
		vc.CloseWith(unauthenticated, "not signed in")
		return
	}
	if !p.MayUseDevices() {
		// The platform administrator has no devices; a pending password change comes first.
		vc.CloseWith(forbidden, "not allowed for this account")
		return
	}
	vc.principal, vc.token = p, c.Value
	vc.lastAuth.Store(g.clock.Now().UnixNano())
	g.viewers.add(vc)
	if g.metrics != nil {
		g.metrics.ViewersConnected.Inc()
	}
	g.serveViewer(vc) //nolint:contextcheck // logging only
}

func (g *Gateway) readViewer(v *viewerConn) (*rdeskv1.ViewerFrame, error) {
	data, err := v.readFrame()
	if err != nil {
		return nil, err
	}
	var f rdeskv1.ViewerFrame
	if err := proto.Unmarshal(data, &f); err != nil {
		v.CloseWith(badRequest, "malformed frame")
		return nil, errBadFrame
	}
	if f.Version != ProtocolVersion {
		v.sendError(f.MsgId, "version_unsupported", "Unsupported protocol version.")
		v.CloseWith(badRequest, "unsupported version")
		return nil, errBadFrame
	}
	return &f, nil
}

func (g *Gateway) serveViewer(v *viewerConn) {
	for {
		f, err := g.readViewer(v)
		if err != nil {
			return
		}
		if !g.handleViewerFrame(v, f) {
			return
		}
	}
}

func (g *Gateway) handleViewerFrame(v *viewerConn, f *rdeskv1.ViewerFrame) bool {
	ctx := v.ctx
	reply := func(err error) {
		if err == nil {
			return
		}
		if e, ok := apperr.As(err); ok && e.Kind != apperr.KindInternal {
			v.sendError(f.MsgId, e.Code, e.Detail)
			return
		}
		g.log.ErrorContext(ctx, "viewer frame", "error", err)
		v.sendError(f.MsgId, "internal", "")
	}
	switch p := f.Payload.(type) {
	case *rdeskv1.ViewerFrame_SubscribeDevices:
		if !v.subscribed {
			v.subscribed = true
			go g.pumpPresence(v)
		}
	case *rdeskv1.ViewerFrame_SessionJoin:
		reply(g.joinSession(v, f.MsgId, p.SessionJoin.GetSessionId()))
	case *rdeskv1.ViewerFrame_Signal:
		g.relayViewerSignal(v, f.MsgId, p.Signal)
	case *rdeskv1.ViewerFrame_SessionEnd:
		id, ok := sessionID(p.SessionEnd.GetSessionId())
		if !ok {
			reply(remotesvc.ErrNotJoinable)
			break
		}
		reply(g.sessions.EndFromViewer(ctx, v.principal, v.id, id))
	case *rdeskv1.ViewerFrame_Ping:
		v.sendServer(f.MsgId, func(vf *rdeskv1.ViewerServerFrame) {
			vf.Payload = &rdeskv1.ViewerServerFrame_Pong{Pong: &rdeskv1.Pong{TsMs: p.Ping.GetTsMs()}}
		})
	default:
		v.CloseWith(badRequest, "unexpected frame")
		return false
	}
	return true
}

// joinSession handles SessionJoin. The first join asks the agent to take the session; a later one
// is a viewer that came back within the grace period.
func (g *Gateway) joinSession(v *viewerConn, corr uint64, raw string) error {
	id, ok := sessionID(raw)
	if !ok {
		return remotesvc.ErrNotJoinable
	}
	info, err := g.sessions.Join(v.ctx, v.principal, id, v.id)
	if err != nil {
		return err //nolint:wrapcheck // apperr passes through
	}
	if !info.First {
		if info.Session.State != remotesvc.StateRequested {
			v.sendServer(corr, func(vf *rdeskv1.ViewerServerFrame) {
				vf.Payload = &rdeskv1.ViewerServerFrame_SessionReady{SessionReady: &rdeskv1.SessionReady{SessionId: id.String()}}
			})
		}
		return nil
	}
	ac := g.agents.get(info.Session.DeviceID)
	if ac == nil || ac.org != info.Session.OrgID {
		// The agent left between the REST call and the join.
		if err := g.sessions.EndDeviceSession(v.ctx, info.Session.OrgID, info.Session.DeviceID, rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_LOST); err != nil {
			return err //nolint:wrapcheck // already prefixed
		}
		return nil
	}
	ice := make([]*rdeskv1.IceServer, 0, len(info.ICE))
	for _, s := range info.ICE {
		ice = append(ice, &rdeskv1.IceServer{Urls: s.URLs, Username: s.Username, Credential: s.Credential})
	}
	ac.sendServer(0, func(f *rdeskv1.ServerFrame) {
		f.Payload = &rdeskv1.ServerFrame_SessionRequest{SessionRequest: &rdeskv1.SessionRequest{
			SessionId: id.String(), IceServers: ice, ViewerUserAgent: info.ViewerUserAgent,
		}}
	})
	return nil
}

// relayViewerSignal forwards a signal to the agent of the session, if this connection owns it.
func (g *Gateway) relayViewerSignal(v *viewerConn, corr uint64, sig *rdeskv1.Signal) {
	id, ok := sessionID(sig.GetSessionId())
	route, live := g.sessions.RouteOf(id)
	if !ok || !live || route.OrgID != v.principal.OrgID || route.UserID != v.principal.UserID || route.ViewerConn != v.id ||
		(route.State != remotesvc.StateConnecting && route.State != remotesvc.StateActive) {
		v.sendError(corr, "session_not_joinable", "No such session on this connection.")
		return
	}
	ac := g.agents.get(route.DeviceID)
	if ac == nil || ac.org != route.OrgID {
		return
	}
	g.debugSignal("viewer->agent", sig)
	ac.sendServer(corr, func(f *rdeskv1.ServerFrame) { f.Payload = &rdeskv1.ServerFrame_Signal{Signal: sig} })
}

// pumpPresence sends the snapshot of the organization's devices, then every change.
func (g *Gateway) pumpPresence(v *viewerConn) {
	sub := g.bus.Subscribe(PresenceTopic(v.principal.OrgID), 256)
	defer sub.Close()
	g.sendSnapshot(v)
	dropped := sub.Dropped()
	for {
		select {
		case <-v.ctx.Done():
			return
		case ev, ok := <-sub.C():
			if !ok {
				return
			}
			if d := sub.Dropped(); d != dropped {
				dropped = d // events were lost: start again from the truth
				g.sendSnapshot(v)
				continue
			}
			if pe, ok := ev.Payload.(PresenceEvent); ok {
				v.sendPresence(pe.DeviceID, View{State: pe.State, Since: pe.Since, LastSeen: timePtr(pe.LastSeen), ActiveSessionID: pe.ActiveSessionID})
			}
		}
	}
}

func timePtr(t time.Time) *time.Time {
	if t.IsZero() {
		return nil
	}
	return &t
}

// sendSnapshot sends the presence of every device of the organization that can take a session.
func (g *Gateway) sendSnapshot(v *viewerConn) {
	ds, err := g.devices.ListDevices(v.ctx, v.principal.OrgID)
	if err != nil {
		g.log.ErrorContext(v.ctx, "presence snapshot", "error", err)
		return
	}
	for _, d := range ds {
		if d.Status != devicessvc.StatusActive {
			continue
		}
		v.sendPresence(d.ID, g.tracker.View(v.ctx, d))
	}
}

func protoState(s presence.State) rdeskv1.DevicePresenceState {
	switch s {
	case StateOnline:
		return rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_ONLINE
	case StateSleep:
		return rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_SLEEP
	case StateOffline:
		return rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_OFFLINE
	default:
		return rdeskv1.DevicePresenceState_DEVICE_PRESENCE_STATE_UNSPECIFIED // unknown
	}
}

func (v *viewerConn) sendPresence(device uuid.UUID, view View) {
	dp := &rdeskv1.DevicePresence{DeviceId: device.String(), State: protoState(view.State), SinceMs: view.Since.UnixMilli()}
	if view.LastSeen != nil {
		dp.LastSeenMs = view.LastSeen.UnixMilli()
	}
	if view.ActiveSessionID != uuid.Nil {
		dp.ActiveSessionId = view.ActiveSessionID.String()
	}
	v.sendServer(0, func(f *rdeskv1.ViewerServerFrame) {
		f.Payload = &rdeskv1.ViewerServerFrame_DevicePresence{DevicePresence: dp}
	})
}
