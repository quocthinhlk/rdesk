package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/remote/store"
)

// Grant is what the viewer receives when a session is reserved.
type Grant struct {
	SessionID uuid.UUID
	ICE       []IceServer
	ExpiresAt time.Time
}

// errLocked means the partial unique index refused a second live session for the device.
var errLocked = errors.New("remote: device is locked")

const maxUserAgent = 256

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

func (s *Service) allow(p authz.Principal) error {
	if ok, wait := s.limiter.Allow("user:" + p.UserID.String()); !ok {
		return apperr.RateLimited(wait)
	}
	return nil
}

// Create reserves the device for the caller. The device must be active and its agent connected; the
// partial unique index is the lock, so two callers cannot both win (CLAUDE.md §7.7).
func (s *Service) Create(ctx context.Context, p authz.Principal, deviceID uuid.UUID, meta Meta) (Grant, error) {
	if err := s.allow(p); err != nil {
		return Grant{}, err
	}
	return s.open(ctx, p, deviceID, meta)
}

// checkAvailable returns not_found for a device of another organization and device_unavailable for
// one that cannot take a session now.
func (s *Service) checkAvailable(ctx context.Context, orgID, deviceID uuid.UUID) error {
	d, err := s.devices.GetDevice(ctx, orgID, deviceID)
	if err != nil {
		return err //nolint:wrapcheck // apperr passes through
	}
	if d.Status != devicessvc.StatusActive || !s.presence.IsOnline(ctx, orgID, deviceID) {
		return ErrDeviceUnavailable
	}
	return nil
}

func (s *Service) open(ctx context.Context, p authz.Principal, deviceID uuid.UUID, meta Meta) (Grant, error) {
	if err := s.checkAvailable(ctx, p.OrgID, deviceID); err != nil {
		return Grant{}, err
	}
	ua := clip(meta.UserAgent, maxUserAgent)
	for range 2 {
		now := s.clock.Now()
		id := ids.New()
		var row store.RemoteSession
		err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
			var err error
			row, err = s.q.WithTx(tx).CreateRemoteSession(ctx, store.CreateRemoteSessionParams{
				ID: id, OrgID: p.OrgID, DeviceID: deviceID, UserID: p.UserID,
				WebSessionID: uuid.NullUUID{UUID: p.SessionID, Valid: p.SessionID != uuid.Nil},
				StartedAt:    now, UserAgent: &ua,
			})
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23505" {
				return errLocked
			}
			if err != nil {
				return fmt.Errorf("remote: create session: %w", err)
			}
			return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
				OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: p.UserID, Action: auditsvc.ActionSessionStarted,
				TargetType: "remote_session", TargetID: id, IP: meta.IP,
				Metadata: map[string]any{"device_id": deviceID, "user_agent": ua},
			})
		})
		if errors.Is(err, errLocked) {
			holder, herr := s.q.GetLiveSessionByDevice(ctx, store.GetLiveSessionByDeviceParams{OrgID: p.OrgID, DeviceID: deviceID})
			if db.IsNotFound(herr) {
				continue // the holder ended in between; try once more
			}
			if herr != nil {
				return Grant{}, fmt.Errorf("remote: holder: %w", herr)
			}
			e := apperr.New(apperr.KindConflict, "session_active", "The device already has a session.")
			e.Extra = map[string]any{"holder": map[string]any{
				"id": holder.ID, "started_at": holder.StartedAt.UTC(), "user_agent": deref(holder.UserAgent),
			}}
			return Grant{}, e
		}
		if err != nil {
			return Grant{}, err
		}

		sess := toSession(row)
		s.mu.Lock()
		s.live[id] = &liveSession{
			Session: sess, grantExpires: now.Add(s.cfg.GrantTTL), maxAt: now.Add(s.cfg.MaxDuration),
		}
		s.byDevice[deviceID] = id
		s.setActiveGauge()
		n := s.notifier
		s.mu.Unlock()
		n.SessionStarted(sess)
		return Grant{SessionID: id, ICE: s.cfg.TURN.ICEServers(id, now), ExpiresAt: now.Add(s.cfg.GrantTTL)}, nil
	}
	return Grant{}, apperr.New(apperr.KindConflict, "session_active", "The device already has a session.")
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// Takeover ends the device's live session with TAKEN_OVER and opens a new one, after the caller
// proved the second factor again (ADR-0009, CLAUDE.md §7.2).
func (s *Service) Takeover(ctx context.Context, p authz.Principal, deviceID uuid.UUID, code string, meta Meta) (Grant, error) {
	if err := s.allow(p); err != nil {
		return Grant{}, err
	}
	if err := s.totp.ConfirmTOTP(ctx, p, code, meta.IP); err != nil {
		if apperr.IsKind(err, apperr.KindUnauthenticated) {
			return Grant{}, ErrTOTPInvalid
		}
		return Grant{}, err //nolint:wrapcheck // apperr passes through
	}
	if err := s.checkAvailable(ctx, p.OrgID, deviceID); err != nil {
		return Grant{}, err
	}
	old, err := s.q.GetLiveSessionByDevice(ctx, store.GetLiveSessionByDeviceParams{OrgID: p.OrgID, DeviceID: deviceID})
	if db.IsNotFound(err) {
		return Grant{}, ErrNoActiveSession
	}
	if err != nil {
		return Grant{}, fmt.Errorf("remote: takeover lookup: %w", err)
	}
	if err := s.end(ctx, old.OrgID, old.ID, rdeskv1.SessionEndReason_SESSION_END_REASON_TAKEN_OVER, SourceAPI,
		auditsvc.Entry{ActorType: auditsvc.ActorUser, ActorID: p.UserID, IP: meta.IP}); err != nil {
		return Grant{}, err
	}
	grant, err := s.open(ctx, p, deviceID, meta)
	if err != nil {
		return Grant{}, err
	}
	s.record(ctx, auditsvc.Entry{
		OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: p.UserID, Action: auditsvc.ActionSessionTakenOver,
		TargetType: "remote_session", TargetID: grant.SessionID, IP: meta.IP,
		Metadata: map[string]any{"device_id": deviceID, "previous_session_id": old.ID, "previous_user_id": old.UserID},
	})
	return grant, nil
}

// Get returns a session of the caller.
func (s *Service) Get(ctx context.Context, p authz.Principal, id uuid.UUID) (Session, error) {
	row, err := s.q.GetRemoteSession(ctx, store.GetRemoteSessionParams{OrgID: p.OrgID, ID: id})
	if db.IsNotFound(err) || err == nil && row.UserID != p.UserID {
		return Session{}, apperr.ErrNotFound
	}
	if err != nil {
		return Session{}, fmt.Errorf("remote: get: %w", err)
	}
	return toSession(row), nil
}

// ActiveSessionOf returns the live session that holds the device, if any.
func (s *Service) ActiveSessionOf(deviceID uuid.UUID) (Session, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	id, ok := s.byDevice[deviceID]
	if !ok {
		return Session{}, false
	}
	return s.live[id].Session, true
}

// Route says who owns a live session, for the gateway to check before it forwards anything.
type Route struct {
	OrgID      uuid.UUID
	DeviceID   uuid.UUID
	UserID     uuid.UUID
	ViewerConn string
	State      State
}

// RouteOf returns the owners of a live session.
func (s *Service) RouteOf(id uuid.UUID) (Route, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	ls, ok := s.live[id]
	if !ok {
		return Route{}, false
	}
	return Route{OrgID: ls.OrgID, DeviceID: ls.DeviceID, UserID: ls.UserID, ViewerConn: ls.viewerConn, State: ls.State}, true
}

// JoinInfo is the outcome of Join.
type JoinInfo struct {
	Session         Session
	ICE             []IceServer
	ViewerUserAgent string
	// First is true for the first join: the gateway sends SessionRequest to the agent. A later join
	// is a viewer that reconnected within the grace period.
	First bool
}

// Join attaches a viewer connection to its session. Only the user who created it can join, before
// the grant expires; after a lost WebSocket the same user can join again from a new connection.
func (s *Service) Join(_ context.Context, p authz.Principal, id uuid.UUID, connID string) (JoinInfo, error) {
	now := s.clock.Now()
	s.mu.Lock()
	defer s.mu.Unlock()
	ls, ok := s.live[id]
	if !ok || ls.OrgID != p.OrgID || ls.UserID != p.UserID {
		return JoinInfo{}, ErrNotJoinable
	}
	info := JoinInfo{Session: ls.Session, ICE: s.cfg.TURN.ICEServers(id, now), ViewerUserAgent: ls.UserAgent}
	if !ls.joined {
		if !now.Before(ls.grantExpires) {
			return JoinInfo{}, ErrNotJoinable
		}
		ls.joined, ls.viewerConn = true, connID
		ls.acceptDeadline = now.Add(s.cfg.AcceptTimeout)
		info.First = true
		return info, nil
	}
	if ls.viewerLostAt.IsZero() && ls.viewerConn != connID {
		return JoinInfo{}, ErrNotJoinable // the owner is still connected elsewhere
	}
	ls.viewerConn, ls.viewerLostAt = connID, time.Time{}
	return info, nil
}

// AgentAccept moves a session to connecting. It returns the viewer connection to tell.
func (s *Service) AgentAccept(ctx context.Context, deviceID, id uuid.UUID) (viewerConn string, err error) {
	ls, ok := s.ownedByDevice(deviceID, id)
	if !ok || ls.State != StateRequested || !ls.joined {
		return "", ErrNotJoinable
	}
	n, err := s.q.SetSessionConnecting(ctx, store.SetSessionConnectingParams{OrgID: ls.OrgID, ID: id})
	if err != nil {
		return "", fmt.Errorf("remote: accept: %w", err)
	}
	if n == 0 {
		return "", ErrNotJoinable
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	cur, ok := s.live[id]
	if !ok {
		return "", ErrNotJoinable
	}
	cur.State = StateConnecting
	cur.acceptDeadline = time.Time{}
	cur.iceDeadline = s.clock.Now().Add(s.cfg.ICETimeout)
	return cur.viewerConn, nil
}

// AgentConnected moves a session to active once the media path is up.
func (s *Service) AgentConnected(ctx context.Context, deviceID, id uuid.UUID, ct rdeskv1.ConnectionType) error {
	ls, ok := s.ownedByDevice(deviceID, id)
	if !ok || ls.State != StateConnecting {
		return ErrNotJoinable
	}
	name := ConnectionTypeName(ct)
	now := s.clock.Now()
	n, err := s.q.SetSessionActive(ctx, store.SetSessionActiveParams{OrgID: ls.OrgID, ID: id, Now: &now, ConnectionType: &name})
	if err != nil {
		return fmt.Errorf("remote: connected: %w", err)
	}
	if n == 0 {
		return ErrNotJoinable
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if cur, ok := s.live[id]; ok {
		cur.State, cur.ConnectionType, cur.iceDeadline = StateActive, name, time.Time{}
		cur.ConnectedAt = &now
	}
	return nil
}

// ownedByDevice returns a copy of the live session if it belongs to the agent's device.
func (s *Service) ownedByDevice(deviceID, id uuid.UUID) (liveSession, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	ls, ok := s.live[id]
	if !ok || ls.DeviceID != deviceID {
		return liveSession{}, false
	}
	return *ls, true
}

// EndFromViewer ends a session on the word of the connection that owns it.
func (s *Service) EndFromViewer(ctx context.Context, p authz.Principal, connID string, id uuid.UUID) error {
	r, ok := s.RouteOf(id)
	if !ok || r.OrgID != p.OrgID || r.UserID != p.UserID || r.ViewerConn != connID {
		return ErrNotJoinable
	}
	return s.end(ctx, r.OrgID, id, rdeskv1.SessionEndReason_SESSION_END_REASON_USER_DISCONNECT, SourceViewer,
		auditsvc.Entry{ActorType: auditsvc.ActorUser, ActorID: p.UserID})
}

// EndByUser is DELETE /v1/sessions/{id}: the user ends their own session. A session that already
// ended succeeds; one that is not the caller's is not_found.
func (s *Service) EndByUser(ctx context.Context, p authz.Principal, id uuid.UUID, meta Meta) error {
	if _, err := s.Get(ctx, p, id); err != nil {
		return err
	}
	return s.end(ctx, p.OrgID, id, rdeskv1.SessionEndReason_SESSION_END_REASON_USER_DISCONNECT, SourceAPI,
		auditsvc.Entry{ActorType: auditsvc.ActorUser, ActorID: p.UserID, IP: meta.IP})
}

// AgentEnd ends a session on the word of the agent. Reasons an agent has no business giving become
// AGENT_DISCONNECT. detail is a short machine word for the audit log, such as a reject reason.
func (s *Service) AgentEnd(ctx context.Context, deviceID, id uuid.UUID, reason rdeskv1.SessionEndReason, detail string) error {
	ls, ok := s.ownedByDevice(deviceID, id)
	if !ok {
		return ErrNotJoinable
	}
	switch reason {
	case rdeskv1.SessionEndReason_SESSION_END_REASON_ICE_FAILED, rdeskv1.SessionEndReason_SESSION_END_REASON_ERROR,
		rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_DISCONNECT:
	default:
		reason = rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_DISCONNECT
	}
	return s.end(ctx, ls.OrgID, id, reason, SourceAgent,
		auditsvc.Entry{ActorType: auditsvc.ActorDevice, ActorID: deviceID, Metadata: map[string]any{"detail": detail}})
}

// EndDeviceSession ends the live session of a device, if any, for a reason the server decided.
func (s *Service) EndDeviceSession(ctx context.Context, orgID, deviceID uuid.UUID, reason rdeskv1.SessionEndReason) error {
	s.mu.Lock()
	id, ok := s.byDevice[deviceID]
	s.mu.Unlock()
	if !ok {
		return nil
	}
	return s.end(ctx, orgID, id, reason, SourceServer, auditsvc.Entry{ActorType: auditsvc.ActorSystem})
}

// end finishes a session once. The database decides who wins when callers race: the one whose
// UPDATE returns the row reports the end. A session missing from memory (left by a dead process) is
// ended in the database all the same.
func (s *Service) end(ctx context.Context, orgID, id uuid.UUID, reason rdeskv1.SessionEndReason, src Source, actor auditsvc.Entry) error {
	now := s.clock.Now()
	var row store.RemoteSession
	won := false
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		var err error
		row, err = s.q.WithTx(tx).EndRemoteSession(ctx, store.EndRemoteSessionParams{
			OrgID: orgID, ID: id, Now: &now, EndReason: ptr(ReasonName(reason)),
		})
		if db.IsNotFound(err) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("remote: end session: %w", err)
		}
		won = true
		dur := now.Sub(row.StartedAt)
		meta := map[string]any{
			"reason": ReasonName(reason), "connection_type": deref(row.ConnectionType), "duration_s": int64(dur.Seconds()),
			"source": string(src), "device_id": row.DeviceID, "user_id": row.UserID,
		}
		for k, v := range actor.Metadata {
			meta[k] = v
		}
		actor.OrgID, actor.Action, actor.TargetType, actor.TargetID, actor.Metadata = orgID, auditsvc.ActionSessionEnded, "remote_session", id, meta
		return s.audit.WithTx(tx).Record(ctx, actor)
	})
	if err != nil {
		return err
	}

	s.mu.Lock()
	ls := s.live[id]
	var conn string
	if ls != nil {
		conn = ls.viewerConn
		delete(s.live, id)
		if s.byDevice[ls.DeviceID] == id {
			delete(s.byDevice, ls.DeviceID)
		}
	}
	s.setActiveGauge()
	n := s.notifier
	s.mu.Unlock()
	if !won {
		return nil
	}
	ct := deref(row.ConnectionType)
	if s.metrics != nil {
		label := ct
		if label == "" {
			label = "none"
		}
		s.metrics.SessionsEnded.WithLabelValues(ReasonName(reason), label).Inc()
	}
	n.SessionEnded(Ended{
		Session: toSession(row), Reason: reason, Source: src, ViewerConn: conn, Duration: now.Sub(row.StartedAt), ConnectionType: ct,
	})
	return nil
}

func ptr[T any](v T) *T { return &v }

// ViewerGone starts the grace period of a session whose viewer connection dropped.
func (s *Service) ViewerGone(id uuid.UUID, connID string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if ls, ok := s.live[id]; ok && ls.viewerConn == connID && ls.viewerLostAt.IsZero() {
		ls.viewerLostAt = s.clock.Now()
	}
}

// ViewerSessions returns the live sessions owned by a viewer connection.
func (s *Service) ViewerSessions(connID string) []uuid.UUID {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []uuid.UUID
	for id, ls := range s.live {
		if ls.viewerConn == connID {
			out = append(out, id)
		}
	}
	return out
}

// AgentGone starts the grace period of the device's session when its agent connection dropped.
func (s *Service) AgentGone(deviceID uuid.UUID) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if id, ok := s.byDevice[deviceID]; ok && s.live[id].agentLostAt.IsZero() {
		s.live[id].agentLostAt = s.clock.Now()
	}
}

// AgentBack ends the grace period: the agent reconnected in time.
func (s *Service) AgentBack(deviceID uuid.UUID) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if id, ok := s.byDevice[deviceID]; ok {
		s.live[id].agentLostAt = time.Time{}
	}
}

// Sweep ends every session whose deadline has passed. The gateway calls it on a timer; a test
// moves the fake clock and calls it, or waits for the timer.
func (s *Service) Sweep(ctx context.Context) {
	now := s.clock.Now()
	type due struct {
		org, id uuid.UUID
		reason  rdeskv1.SessionEndReason
	}
	var list []due
	s.mu.Lock()
	for id, ls := range s.live {
		var r rdeskv1.SessionEndReason
		switch {
		case !now.Before(ls.maxAt):
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_MAX_DURATION
		case !ls.joined && !now.Before(ls.grantExpires):
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_VIEWER_LOST
		case !ls.viewerLostAt.IsZero() && now.Sub(ls.viewerLostAt) >= s.cfg.ViewerGrace:
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_VIEWER_LOST
		case !ls.agentLostAt.IsZero() && now.Sub(ls.agentLostAt) >= s.cfg.AgentGrace:
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_LOST
		case ls.State == StateRequested && !ls.acceptDeadline.IsZero() && !now.Before(ls.acceptDeadline):
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_AGENT_TIMEOUT
		case ls.State == StateConnecting && !ls.iceDeadline.IsZero() && !now.Before(ls.iceDeadline):
			r = rdeskv1.SessionEndReason_SESSION_END_REASON_ICE_FAILED
		default:
			continue
		}
		list = append(list, due{ls.OrgID, id, r})
	}
	s.mu.Unlock()
	for _, d := range list {
		if err := s.end(ctx, d.org, d.id, d.reason, SourceServer, auditsvc.Entry{ActorType: auditsvc.ActorSystem}); err != nil {
			log.FromContext(ctx).ErrorContext(ctx, "end expired session", "error", err)
		}
	}
}

// Recover ends the sessions a dead process left behind; call it before serving. Their locks would
// otherwise hold devices until someone took them over.
func (s *Service) Recover(ctx context.Context) error {
	rows, err := s.q.ListLiveRemoteSessions(ctx)
	if err != nil {
		return fmt.Errorf("remote: recover: %w", err)
	}
	for _, r := range rows {
		if err := s.end(ctx, r.OrgID, r.ID, rdeskv1.SessionEndReason_SESSION_END_REASON_SERVER_SHUTDOWN, SourceServer,
			auditsvc.Entry{ActorType: auditsvc.ActorSystem, Metadata: map[string]any{"recovered": true}}); err != nil {
			return err
		}
	}
	return nil
}

// Shutdown ends every live session with SERVER_SHUTDOWN.
func (s *Service) Shutdown(ctx context.Context) {
	s.mu.Lock()
	type item struct{ org, id uuid.UUID }
	var all []item
	for id, ls := range s.live {
		all = append(all, item{ls.OrgID, id})
	}
	s.mu.Unlock()
	for _, it := range all {
		if err := s.end(ctx, it.org, it.id, rdeskv1.SessionEndReason_SESSION_END_REASON_SERVER_SHUTDOWN, SourceServer,
			auditsvc.Entry{ActorType: auditsvc.ActorSystem}); err != nil {
			log.FromContext(ctx).ErrorContext(ctx, "end session at shutdown", "error", err)
		}
	}
}
