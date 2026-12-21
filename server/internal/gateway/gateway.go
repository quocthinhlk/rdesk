// Package gateway holds the WebSocket side of the server: the agent hub (/v1/agent/ws), the viewer
// hub (/v1/viewer/ws), presence, and the forwarding of WebRTC signaling between the two. It never
// touches media (ADR-0005).
//
// Connection state stays behind interfaces so that several nodes can share it later: presence in
// presence.Store, events in bus.Bus, the session lock in the database (remote service). What is
// still process-local is the set of open sockets, which cannot be anything else.
package gateway

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
	remotesvc "github.com/quocthinhlk/rdesk/server/internal/remote/service"
)

// ProtocolVersion is the envelope version this server speaks.
const ProtocolVersion = 1

// Config tunes the gateway.
type Config struct {
	PublicOrigin *url.URL
	// CookieName is the session cookie of the viewer.
	CookieName string
	// AgentHeartbeat is what AuthOk tells the agent; PresenceTimeout is the silence after which an
	// agent counts as gone.
	AgentHeartbeat  time.Duration
	PresenceTimeout time.Duration
	// ViewerTimeout is the silence after which a viewer is dropped (viewers ping every 20 s).
	ViewerTimeout time.Duration
	// AuthTimeout is the time an agent has for Hello, and again for AuthResponse.
	AuthTimeout time.Duration
	// SweepInterval is how often deadlines are checked, in real time.
	SweepInterval time.Duration
	// RevalidateEvery is how often a viewer's web session is checked again while its socket is open.
	RevalidateEvery time.Duration
	// SendQueue is the capacity of each connection's send queue.
	SendQueue int
	// FrameRate limits the frames a connection may send.
	FrameRate config.Rate
}

// DefaultConfig returns the production settings for the given configuration.
func DefaultConfig(c *config.Config, cookieName string) Config {
	return Config{
		PublicOrigin: c.PublicOrigin, CookieName: cookieName, AgentHeartbeat: c.AgentHeartbeat,
		PresenceTimeout: c.PresenceTimeout, ViewerTimeout: 60 * time.Second, AuthTimeout: 10 * time.Second,
		SweepInterval: time.Second, RevalidateEvery: 30 * time.Second, SendQueue: 64,
		FrameRate: config.Rate{Count: 200, Period: time.Second},
	}
}

// Authenticator resolves the session cookie of a viewer (the identity service).
type Authenticator interface {
	Authenticate(ctx context.Context, token string) (authz.Principal, error)
}

// Deps are what the gateway is built from.
type Deps struct {
	Config   Config
	Clock    clock.Clock
	Logger   *slog.Logger
	Metrics  *metrics.Registry // may be nil
	Devices  *devicessvc.Service
	Sessions *remotesvc.Service
	Auth     Authenticator
	Bus      bus.Bus
	// Tracker is the presence tracker, shared with the session service.
	Tracker *Tracker
	// Pool lets the gateway LISTEN for device revocations made by the CLI, which runs in another
	// process than the Bus. Nil disables that.
	Pool *pgxpool.Pool
}

// Gateway is the WebSocket gateway.
type Gateway struct {
	cfg      Config
	clock    clock.Clock
	log      *slog.Logger
	metrics  *metrics.Registry
	devices  *devicessvc.Service
	sessions *remotesvc.Service
	auth     Authenticator
	bus      bus.Bus
	tracker  *Tracker
	pool     *pgxpool.Pool

	agents  *agentHub
	viewers *viewerHub
}

// New builds the gateway and registers it as the notifier of the session service.
func New(d Deps) *Gateway {
	g := &Gateway{
		cfg: d.Config, clock: d.Clock, log: d.Logger, metrics: d.Metrics, devices: d.Devices, sessions: d.Sessions,
		auth: d.Auth, bus: d.Bus, pool: d.Pool,
		tracker: d.Tracker,
		agents:  &agentHub{byDevice: map[uuid.UUID]*agentConn{}, pending: map[*agentConn]struct{}{}},
		viewers: &viewerHub{byID: map[string]*viewerConn{}},
	}
	d.Sessions.SetNotifier(g)
	return g
}

// Tracker returns the presence tracker.
func (g *Gateway) Tracker() *Tracker { return g.tracker }

func (g *Gateway) newLimiter() ratelimit.Limiter {
	return ratelimit.NewTokenBucket(g.clock, g.cfg.FrameRate.Count, g.cfg.FrameRate.Period)
}

func (g *Gateway) closedMetric(endpoint string) func(websocket.StatusCode) {
	return func(code websocket.StatusCode) {
		if g.metrics != nil {
			g.metrics.WSClosed.WithLabelValues(endpoint, code.String()).Inc()
		}
	}
}

// Run serves the background work until ctx ends: deadlines, revocations and, at the end, the
// shutdown of every session and socket. It returns after the shutdown is done.
func (g *Gateway) Run(ctx context.Context) error {
	if err := g.sessions.Recover(ctx); err != nil {
		return err //nolint:wrapcheck // already prefixed
	}
	revoked := g.bus.Subscribe(devicessvc.TopicDeviceRevoked, 256)
	defer revoked.Close()

	var wg sync.WaitGroup
	if g.pool != nil {
		wg.Add(1)
		go func() {
			defer wg.Done()
			db.Listen(ctx, g.pool, devicessvc.ChannelDeviceRevoked, g.log, func(payload string) {
				if ev, ok := devicessvc.ParseRevokedNotification(payload); ok {
					g.bus.Publish(ctx, devicessvc.TopicDeviceRevoked, ev)
				}
			})
		}()
	}
	wg.Add(1)
	go func() {
		defer wg.Done()
		for {
			select {
			case <-ctx.Done():
				return
			case ev, ok := <-revoked.C():
				if !ok {
					return
				}
				if r, ok := ev.Payload.(devicessvc.RevokedEvent); ok {
					g.onRevoked(ctx, r)
				}
			}
		}
	}()

	t := time.NewTicker(g.cfg.SweepInterval)
	defer t.Stop()
loop:
	for {
		select {
		case <-ctx.Done():
			break loop
		case <-t.C:
			g.sweep(ctx)
		}
	}
	wg.Wait()
	g.shutdown() //nolint:contextcheck // shutdown and cleanup run after the contexts ended
	return nil
}

func (g *Gateway) shutdown() {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	g.sessions.Shutdown(ctx)
	var conns []*conn
	for _, c := range g.agents.all() {
		c.CloseWith(websocket.StatusGoingAway, "server shutting down")
		conns = append(conns, c.conn)
	}
	for _, c := range g.viewers.all() {
		c.CloseWith(websocket.StatusGoingAway, "server shutting down")
		conns = append(conns, c.conn)
	}
	// Give the close handshakes a moment before the HTTP server cuts what is left.
	deadline := time.After(3 * time.Second)
	for _, c := range conns {
		select {
		case <-c.done:
		case <-deadline:
			return
		}
	}
}

// onRevoked ends the device's session, tells its agent and drops the agent's socket.
func (g *Gateway) onRevoked(ctx context.Context, ev devicessvc.RevokedEvent) {
	if err := g.sessions.EndDeviceSession(ctx, ev.OrgID, ev.DeviceID, rdeskv1.SessionEndReason_SESSION_END_REASON_DEVICE_REVOKED); err != nil {
		g.log.ErrorContext(ctx, "end session of revoked device", "error", err)
	}
	if ac := g.agents.get(ev.DeviceID); ac != nil && ac.org == ev.OrgID {
		ac.sendServer(0, func(f *rdeskv1.ServerFrame) { f.Payload = &rdeskv1.ServerFrame_Revoked{Revoked: &rdeskv1.Revoked{}} })
		ac.CloseWith(forbidden, "device revoked")
		g.agentFinish(ac) //nolint:contextcheck // shutdown and cleanup run after the contexts ended
	}
}

// sweep checks every deadline that depends on the clock.
func (g *Gateway) sweep(ctx context.Context) {
	now := g.clock.Now()
	for _, ac := range g.agents.snapshot() {
		switch {
		case !ac.authed.Load():
			if now.UnixNano() >= ac.authDeadline.Load() {
				ac.CloseWith(unauthenticated, "authentication timeout")
			}
		case ac.accessExpires.Load() != 0 && now.UnixNano() >= ac.accessExpires.Load():
			// The device's token ran out (ADR-0016): end its session and drop it like a revoke.
			g.onRevoked(ctx, devicessvc.RevokedEvent{OrgID: ac.org, DeviceID: ac.device})
		case ac.silentFor() >= g.cfg.PresenceTimeout:
			// Mark it gone now: the close handshake of a dead peer can take seconds.
			g.agentFinish(ac) //nolint:contextcheck // shutdown and cleanup run after the contexts ended
			ac.CloseWith(websocket.StatusPolicyViolation, "heartbeat timeout")
		}
	}
	for _, vc := range g.viewers.all() {
		if vc.silentFor() >= g.cfg.ViewerTimeout {
			vc.CloseWith(websocket.StatusPolicyViolation, "ping timeout")
			continue
		}
		if now.Sub(time.Unix(0, vc.lastAuth.Load())) >= g.cfg.RevalidateEvery {
			vc.lastAuth.Store(now.UnixNano())
			go g.revalidate(ctx, vc)
		}
	}
	g.sessions.Sweep(ctx)
	g.tracker.Expire(ctx, func() []devicessvc.Device {
		ds, err := g.devices.ListSeen(ctx)
		if err != nil {
			g.log.ErrorContext(ctx, "list seen devices", "error", err)
		}
		return ds
	})
}

func (g *Gateway) revalidate(ctx context.Context, vc *viewerConn) {
	p, err := g.auth.Authenticate(ctx, vc.token)
	if err != nil || !p.MayUseDevices() || p.UserID != vc.principal.UserID || p.OrgID != vc.principal.OrgID {
		if errors.Is(err, context.Canceled) {
			return
		}
		vc.CloseWith(unauthenticated, "session ended")
	}
}

// --- remote.Notifier ----------------------------------------------------------------------------

var _ remotesvc.Notifier = (*Gateway)(nil)

// SessionStarted marks the device as held.
func (g *Gateway) SessionStarted(s remotesvc.Session) {
	g.tracker.SetActiveSession(context.Background(), s.OrgID, s.DeviceID, s.ID)
}

// SessionEnded tells the sides that did not end the session themselves, and frees the device.
func (g *Gateway) SessionEnded(e remotesvc.Ended) {
	ctx := context.Background()
	g.tracker.SetActiveSession(ctx, e.Session.OrgID, e.Session.DeviceID, uuid.Nil)
	sid := e.Session.ID.String()
	if e.Source != remotesvc.SourceAgent {
		if ac := g.agents.get(e.Session.DeviceID); ac != nil {
			ac.sendServer(0, func(f *rdeskv1.ServerFrame) {
				f.Payload = &rdeskv1.ServerFrame_SessionEnd{SessionEnd: &rdeskv1.SessionEnd{SessionId: sid, Reason: e.Reason}}
			})
		}
	}
	if e.ViewerConn != "" && e.Source != remotesvc.SourceViewer {
		if vc := g.viewers.get(e.ViewerConn); vc != nil {
			vc.sendServer(0, func(f *rdeskv1.ViewerServerFrame) {
				f.Payload = &rdeskv1.ViewerServerFrame_SessionEnded{SessionEnded: &rdeskv1.SessionEnded{SessionId: sid, Reason: e.Reason}}
			})
			if e.Reason == rdeskv1.SessionEndReason_SESSION_END_REASON_TAKEN_OVER {
				vc.CloseWith(wsxReplaced, "session taken over")
			}
		}
	}
}

// Handlers returns the two WebSocket handlers.
func (g *Gateway) Handlers() (agent, viewer http.Handler) {
	return http.HandlerFunc(g.serveAgentWS), http.HandlerFunc(g.serveViewerWS)
}
