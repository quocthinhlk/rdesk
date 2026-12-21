// Package service holds the device rules: enrollment tokens, enrollment, the challenge-response
// that proves an agent holds its private key (ADR-0004), and device management.
package service

import (
	"context"
	"encoding/json"
	"fmt"
	"net/netip"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/devices/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
)

// TopicDeviceRevoked is the Bus topic that carries a RevokedEvent. The gateway (P08) closes the
// agent's connection and ends the session when it receives one.
const TopicDeviceRevoked = "device.revoked"

// RevokedEvent is the payload of TopicDeviceRevoked.
type RevokedEvent struct {
	OrgID    uuid.UUID `json:"org_id"`
	DeviceID uuid.UUID `json:"device_id"`
}

// ChannelDeviceRevoked is the PostgreSQL NOTIFY channel that carries a RevokedEvent as JSON. The
// Bus lives inside one process, so this is how a revoke made by the CLI reaches the gateway of the
// running server. The notification is sent in the revoking transaction and delivered at commit.
const ChannelDeviceRevoked = "rdesk_device_revoked"

// ParseRevokedNotification decodes the payload of a ChannelDeviceRevoked notification.
func ParseRevokedNotification(payload string) (RevokedEvent, bool) {
	var ev RevokedEvent
	if err := json.Unmarshal([]byte(payload), &ev); err != nil || ev.DeviceID == uuid.Nil || ev.OrgID == uuid.Nil {
		return RevokedEvent{}, false
	}
	return ev, true
}

// Status of a device, matching the devices check constraint.
type Status string

// Statuses.
const (
	StatusPending Status = "pending"
	StatusActive  Status = "active"
	StatusRevoked Status = "revoked"
)

// Limits of client-supplied text.
const (
	maxNameRunes    = 64
	maxVersionRunes = 64
	maxLabelRunes   = 100
)

// Config tunes the service.
type Config struct {
	// EnrollRate limits the two enrollment endpoints per IP.
	EnrollRate config.Rate
	// ChallengeTTL is how long an agent has to answer a challenge.
	ChallengeTTL time.Duration
}

// DefaultConfig returns the production settings for the given configuration.
func DefaultConfig(c *config.Config) Config {
	return Config{EnrollRate: c.EnrollRateLimit, ChallengeTTL: 30 * time.Second}
}

// DB is what the service needs from the pool.
type DB interface {
	store.DBTX
	db.Beginner
}

// Service is the device service.
type Service struct {
	cfg        Config
	db         DB
	q          *store.Queries
	clock      clock.Clock
	audit      *auditsvc.Recorder
	bus        bus.Bus
	enrollRate ratelimit.Limiter
	challenges *challengeStore
}

// New builds the service.
func New(cfg Config, pool DB, clk clock.Clock, audit *auditsvc.Recorder, b bus.Bus) *Service {
	return &Service{
		cfg: cfg, db: pool, q: store.New(pool), clock: clk, audit: audit, bus: b,
		enrollRate: ratelimit.NewTokenBucket(clk, cfg.EnrollRate.Count, cfg.EnrollRate.Period),
		challenges: newChallengeStore(clk, cfg.ChallengeTTL),
	}
}

// RequestMeta describes the HTTP client of an unauthenticated request.
type RequestMeta struct {
	IP netip.Addr
}

// Actor is who changes something, for the audit log.
type Actor struct {
	Type string
	ID   uuid.UUID
	IP   netip.Addr
	// Via says where the change came from, for example "cli" or "api".
	Via string
}

// CLIActor is the operator at the server's command line.
func CLIActor() Actor { return Actor{Type: auditsvc.ActorSystem, Via: "cli"} }

// UserActor is a signed-in user of the web client.
func UserActor(userID uuid.UUID, ip netip.Addr) Actor {
	return Actor{Type: auditsvc.ActorUser, ID: userID, IP: ip, Via: "api"}
}

func (a Actor) entry(orgID uuid.UUID, action, targetType string, target uuid.UUID, meta map[string]any) auditsvc.Entry {
	if meta == nil {
		meta = map[string]any{}
	}
	meta["via"] = a.Via
	return auditsvc.Entry{
		OrgID: orgID, ActorType: a.Type, ActorID: a.ID, Action: action,
		TargetType: targetType, TargetID: target, IP: a.IP, Metadata: meta,
	}
}

// Device is an enrolled Mac. The public key stays inside the service.
type Device struct {
	ID           uuid.UUID
	OrgID        uuid.UUID
	Name         string
	Platform     string
	OSVersion    string
	AgentVersion string
	Status       Status
	CreatedAt    time.Time
	LastSeenAt   *time.Time
	RevokedAt    *time.Time
	// AccessExpiresAt comes from the enrollment token: past it the agent cannot authenticate.
	AccessExpiresAt *time.Time
}

// AccessExpired reports whether the device's token has run out at now.
func (d Device) AccessExpired(now time.Time) bool {
	return d.AccessExpiresAt != nil && !now.Before(*d.AccessExpiresAt)
}

func toDevice(d store.Device) Device {
	return Device{
		ID: d.ID, OrgID: d.OrgID, Name: d.Name, Platform: d.Platform, OSVersion: d.OsVersion,
		AgentVersion: d.AgentVersion, Status: Status(d.Status), CreatedAt: d.CreatedAt,
		LastSeenAt: d.LastSeenAt, RevokedAt: d.RevokedAt, AccessExpiresAt: d.AccessExpiresAt,
	}
}

func (s *Service) record(ctx context.Context, e auditsvc.Entry) {
	if err := s.audit.Record(ctx, e); err != nil {
		log.FromContext(ctx).ErrorContext(ctx, "audit failed", "action", e.Action, "error", err)
	}
}

// ListDevices returns the devices of an organization, oldest first.
func (s *Service) ListDevices(ctx context.Context, orgID uuid.UUID) ([]Device, error) {
	rows, err := s.q.ListDevices(ctx, orgID)
	if err != nil {
		return nil, fmt.Errorf("devices: list: %w", err)
	}
	out := make([]Device, 0, len(rows))
	for _, r := range rows {
		out = append(out, toDevice(r))
	}
	return out, nil
}

// GetDevice returns one device. A device of another organization is not_found.
func (s *Service) GetDevice(ctx context.Context, orgID, id uuid.UUID) (Device, error) {
	d, err := s.q.GetDevice(ctx, store.GetDeviceParams{OrgID: orgID, ID: id})
	if db.IsNotFound(err) {
		return Device{}, apperr.ErrNotFound
	}
	if err != nil {
		return Device{}, fmt.Errorf("devices: get: %w", err)
	}
	return toDevice(d), nil
}

// Rename changes the name of a device.
func (s *Service) Rename(ctx context.Context, orgID, id uuid.UUID, name string, by Actor) (Device, error) {
	name = cleanText(name, maxNameRunes)
	if name == "" {
		return Device{}, apperr.Invalid("Device name must not be empty.")
	}
	var out Device
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		d, err := s.q.WithTx(tx).RenameDevice(ctx, store.RenameDeviceParams{OrgID: orgID, ID: id, Name: name})
		if db.IsNotFound(err) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("devices: rename: %w", err)
		}
		out = toDevice(d)
		return s.audit.WithTx(tx).Record(ctx, by.entry(orgID, auditsvc.ActionDeviceRenamed, "device", id, nil))
	})
	return out, err
}

// Approve activates a device that enrolled with a token that requires approval.
func (s *Service) Approve(ctx context.Context, orgID, id uuid.UUID, by Actor) (Device, error) {
	var out Device
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		d, err := q.ApproveDevice(ctx, store.ApproveDeviceParams{OrgID: orgID, ID: id})
		if db.IsNotFound(err) {
			cur, gerr := q.GetDevice(ctx, store.GetDeviceParams{OrgID: orgID, ID: id})
			if db.IsNotFound(gerr) {
				return apperr.ErrNotFound
			}
			if gerr != nil {
				return fmt.Errorf("devices: get: %w", gerr)
			}
			return apperr.New(apperr.KindConflict, "device_not_pending",
				fmt.Sprintf("The device is %s; only a pending device can be approved.", cur.Status))
		}
		if err != nil {
			return fmt.Errorf("devices: approve: %w", err)
		}
		out = toDevice(d)
		return s.audit.WithTx(tx).Record(ctx, by.entry(orgID, auditsvc.ActionDeviceApproved, "device", id, nil))
	})
	return out, err
}

// RevokeAllInOrg revokes every device of an organization, so that their agents disconnect. Account
// deletion calls it before the organization goes away.
func (s *Service) RevokeAllInOrg(ctx context.Context, orgID uuid.UUID) error {
	ids, err := s.q.ListDeviceIDs(ctx, orgID)
	if err != nil {
		return fmt.Errorf("devices: list ids: %w", err)
	}
	for _, id := range ids {
		if _, err := s.Revoke(ctx, orgID, id, Actor{Type: auditsvc.ActorSystem, Via: "account_deleted"}); err != nil {
			return err
		}
	}
	return nil
}

// Revoke ends the trust in a device for good and publishes TopicDeviceRevoked. Revoking a device
// that is already revoked succeeds and publishes the event again, so an operator can repeat it if
// the first event reached nobody (the CLI runs in another process than the gateway).
func (s *Service) Revoke(ctx context.Context, orgID, id uuid.UUID, by Actor) (Device, error) {
	var out Device
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		now := s.clock.Now()
		d, err := q.RevokeDevice(ctx, store.RevokeDeviceParams{OrgID: orgID, ID: id, Now: &now})
		if db.IsNotFound(err) {
			cur, gerr := q.GetDevice(ctx, store.GetDeviceParams{OrgID: orgID, ID: id})
			if db.IsNotFound(gerr) {
				return apperr.ErrNotFound
			}
			if gerr != nil {
				return fmt.Errorf("devices: get: %w", gerr)
			}
			out = toDevice(cur) // already revoked
			return notifyRevoked(ctx, tx, orgID, id)
		}
		if err != nil {
			return fmt.Errorf("devices: revoke: %w", err)
		}
		out = toDevice(d)
		if err := notifyRevoked(ctx, tx, orgID, id); err != nil {
			return err
		}
		return s.audit.WithTx(tx).Record(ctx, by.entry(orgID, auditsvc.ActionDeviceRevoked, "device", id, nil))
	})
	if err != nil {
		return Device{}, err
	}
	// After the commit: a subscriber that re-reads the device must see it revoked.
	s.bus.Publish(ctx, TopicDeviceRevoked, RevokedEvent{OrgID: orgID, DeviceID: id})
	return out, nil
}

func notifyRevoked(ctx context.Context, tx pgx.Tx, orgID, id uuid.UUID) error {
	payload, err := json.Marshal(RevokedEvent{OrgID: orgID, DeviceID: id})
	if err != nil {
		return fmt.Errorf("devices: revoke notification: %w", err)
	}
	if _, err := tx.Exec(ctx, "SELECT pg_notify($1, $2)", ChannelDeviceRevoked, string(payload)); err != nil {
		return fmt.Errorf("devices: notify revoke: %w", err)
	}
	return nil
}

// Touch records that the agent was heard from. Empty versions keep what is stored.
func (s *Service) Touch(ctx context.Context, orgID, id uuid.UUID, agentVersion, osVersion string) error {
	now := s.clock.Now()
	err := s.q.TouchDevice(ctx, store.TouchDeviceParams{
		OrgID: orgID, ID: id, Now: &now,
		AgentVersion: cleanText(agentVersion, maxVersionRunes), OsVersion: cleanText(osVersion, maxVersionRunes),
	})
	if err != nil {
		return fmt.Errorf("devices: touch: %w", err)
	}
	return nil
}

// cleanText makes client-supplied text safe to store and show: control and format characters
// (including bidi overrides) are dropped, every kind of whitespace becomes one space, and the
// result is cut to max characters.
func cleanText(s string, limit int) string {
	if !utf8.ValidString(s) {
		s = string([]rune(s)) // replaces invalid bytes with U+FFFD, which is graphic
	}
	var b []rune
	space := true // drops leading spaces
	for _, r := range s {
		switch {
		case unicode.IsSpace(r):
			if !space {
				b = append(b, ' ')
				space = true
			}
		case unicode.IsGraphic(r):
			b = append(b, r)
			space = false
		}
	}
	for len(b) > 0 && b[len(b)-1] == ' ' {
		b = b[:len(b)-1]
	}
	if len(b) > limit {
		b = b[:limit]
		for len(b) > 0 && b[len(b)-1] == ' ' {
			b = b[:len(b)-1]
		}
	}
	return string(b)
}

// ListSeen returns the active devices that have connected at least once, across organizations.
// Only the gateway uses it, at start-up, to turn devices that never reconnected into OFFLINE.
func (s *Service) ListSeen(ctx context.Context) ([]Device, error) {
	rows, err := s.q.ListSeenDevices(ctx)
	if err != nil {
		return nil, fmt.Errorf("devices: list seen: %w", err)
	}
	out := make([]Device, 0, len(rows))
	for _, r := range rows {
		out = append(out, toDevice(r))
	}
	return out, nil
}
