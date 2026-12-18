// Package service holds the rules of remote-control sessions: one live session per device (the
// session lock), the state machine, takeover, TURN credentials and the deadlines that end a session
// nobody is looking after (ADR-0009, docs/PROTOCOL.md 2.4 to 2.7).
//
// The service does not know about WebSockets. The gateway feeds it what viewers and agents say and
// receives what to tell them through Notifier.
package service

import (
	"context"
	"net/netip"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
	"github.com/quocthinhlk/rdesk/server/internal/remote/store"
)

// State of a session, matching the remote_sessions check constraint.
type State string

// States: requested -> connecting (agent accepted) -> active (media connected) -> ended.
const (
	StateRequested  State = "requested"
	StateConnecting State = "connecting"
	StateActive     State = "active"
	StateEnded      State = "ended"
)

// Source says who ended a session, so the gateway does not echo the news back to them.
type Source string

// Sources.
const (
	SourceViewer Source = "viewer" // the viewer's WebSocket
	SourceAPI    Source = "api"    // REST: DELETE or takeover
	SourceAgent  Source = "agent"
	SourceServer Source = "server" // a timeout, a revoke, shutdown
)

// Errors of the session operations. Codes come from docs/PROTOCOL.md section 3.
var (
	ErrDeviceUnavailable = apperr.New(apperr.KindConflict, "device_unavailable", "The device is offline, asleep or revoked.")
	ErrNoActiveSession   = apperr.New(apperr.KindConflict, "no_active_session", "The device has no session to take over.")
	ErrNotJoinable       = apperr.New(apperr.KindForbidden, "session_not_joinable", "The session cannot be joined.")
	ErrTOTPInvalid       = apperr.New(apperr.KindForbidden, "totp_invalid", "Invalid code.")
)

// Config tunes the service.
type Config struct {
	// GrantTTL is how long the viewer has to send SessionJoin after creating the session.
	GrantTTL time.Duration
	// AcceptTimeout is the time from SessionRequest to SessionAccept; ICETimeout the time from
	// SessionAccept to SessionConnected.
	AcceptTimeout time.Duration
	ICETimeout    time.Duration
	// ViewerGrace and AgentGrace are how long a session survives the loss of one side's WebSocket.
	ViewerGrace time.Duration
	AgentGrace  time.Duration
	MaxDuration time.Duration
	// CreateRate limits session creation and takeover attempts per user.
	CreateRate config.Rate
	TURN       TURNConfig
}

// DefaultConfig returns the production settings for the given configuration.
func DefaultConfig(c *config.Config) Config {
	return Config{
		GrantTTL: 30 * time.Second, AcceptTimeout: 15 * time.Second, ICETimeout: 30 * time.Second,
		ViewerGrace: c.ViewerGrace, AgentGrace: c.AgentGrace, MaxDuration: c.SessionMax,
		CreateRate: config.Rate{Count: 20, Period: time.Minute},
		TURN: TURNConfig{
			Secret: []byte(c.TURNSecret), TURNURLs: c.TURNURLs, STUNURLs: c.STUNURLs, TTL: c.TURNTTL,
		},
	}
}

// Session is a remote session as stored.
type Session struct {
	ID             uuid.UUID
	OrgID          uuid.UUID
	DeviceID       uuid.UUID
	UserID         uuid.UUID
	State          State
	StartedAt      time.Time
	ConnectedAt    *time.Time
	ConnectionType string // p2p, relay_udp, relay_tcp, relay_tls; "" until connected
	UserAgent      string
}

func toSession(r store.RemoteSession) Session {
	s := Session{
		ID: r.ID, OrgID: r.OrgID, DeviceID: r.DeviceID, UserID: r.UserID, State: State(r.State),
		StartedAt: r.StartedAt, ConnectedAt: r.ConnectedAt,
	}
	if r.ConnectionType != nil {
		s.ConnectionType = *r.ConnectionType
	}
	if r.UserAgent != nil {
		s.UserAgent = *r.UserAgent
	}
	return s
}

// Ended describes a session that has just ended, for the gateway to pass on.
type Ended struct {
	Session        Session
	Reason         rdeskv1.SessionEndReason
	Source         Source
	ViewerConn     string // the connection that owned the session, "" if none
	Duration       time.Duration
	ConnectionType string
}

// Notifier receives the outcomes the gateway must pass on. Methods must not block.
type Notifier interface {
	SessionStarted(s Session)
	SessionEnded(e Ended)
}

type nopNotifier struct{}

func (nopNotifier) SessionStarted(Session) {}
func (nopNotifier) SessionEnded(Ended)     {}

// Devices is the device service as the session service sees it.
type Devices interface {
	GetDevice(ctx context.Context, orgID, id uuid.UUID) (devicessvc.Device, error)
}

// Presence tells whether an agent is connected right now.
type Presence interface {
	IsOnline(ctx context.Context, orgID, deviceID uuid.UUID) bool
}

// TOTP confirms a fresh second-factor code of a signed-in user (the identity service).
type TOTP interface {
	ConfirmTOTP(ctx context.Context, p authz.Principal, code string, ip netip.Addr) error
}

// Meta describes the HTTP request that asks for a session.
type Meta struct {
	IP        netip.Addr
	UserAgent string
}

// liveSession is the in-memory state of a session that has not ended. Single process: when the
// gateway runs on several nodes this moves behind an interface with the session lock.
type liveSession struct {
	Session
	joined         bool
	viewerConn     string
	viewerLostAt   time.Time
	agentLostAt    time.Time
	grantExpires   time.Time
	acceptDeadline time.Time
	iceDeadline    time.Time
	maxAt          time.Time
}

// Service is the session service.
type Service struct {
	cfg      Config
	db       DB
	q        *store.Queries
	clock    clock.Clock
	audit    *auditsvc.Recorder
	bus      bus.Bus
	devices  Devices
	presence Presence
	totp     TOTP
	metrics  *metrics.Registry
	limiter  ratelimit.Limiter

	mu       sync.Mutex
	live     map[uuid.UUID]*liveSession
	byDevice map[uuid.UUID]uuid.UUID
	notifier Notifier
}

// DB is what the service needs from the pool.
type DB interface {
	store.DBTX
	db.Beginner
}

// New builds the service. m may be nil.
func New(cfg Config, pool DB, clk clock.Clock, audit *auditsvc.Recorder, b bus.Bus, devices Devices,
	presence Presence, totp TOTP, m *metrics.Registry) *Service {
	return &Service{
		cfg: cfg, db: pool, q: store.New(pool), clock: clk, audit: audit, bus: b, devices: devices,
		presence: presence, totp: totp, metrics: m,
		limiter:  ratelimit.NewTokenBucket(clk, cfg.CreateRate.Count, cfg.CreateRate.Period),
		live:     map[uuid.UUID]*liveSession{},
		byDevice: map[uuid.UUID]uuid.UUID{},
		notifier: nopNotifier{},
	}
}

// SetNotifier installs the gateway. Call it before the server accepts connections.
func (s *Service) SetNotifier(n Notifier) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.notifier = n
}

func (s *Service) record(ctx context.Context, e auditsvc.Entry) {
	if err := s.audit.Record(ctx, e); err != nil {
		log.FromContext(ctx).ErrorContext(ctx, "audit failed", "action", e.Action, "error", err)
	}
}

// ReasonName is the stored and logged name of an end reason, for example "VIEWER_LOST".
func ReasonName(r rdeskv1.SessionEndReason) string {
	return strings.TrimPrefix(r.String(), "SESSION_END_REASON_")
}

// ConnectionTypeName is the API name of a connection type ("p2p", "relay_udp", ...), "" if unknown.
func ConnectionTypeName(c rdeskv1.ConnectionType) string {
	switch c {
	case rdeskv1.ConnectionType_CONNECTION_TYPE_P2P:
		return "p2p"
	case rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_UDP:
		return "relay_udp"
	case rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_TCP:
		return "relay_tcp"
	case rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_TLS:
		return "relay_tls"
	default:
		return ""
	}
}

func (s *Service) setActiveGauge() {
	if s.metrics != nil {
		s.metrics.SessionsActive.Set(float64(len(s.live)))
	}
}
