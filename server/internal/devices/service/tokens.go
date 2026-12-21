package service

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/devices/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
)

// TokenPrefix starts every enrollment token.
const TokenPrefix = "rdt_"

// maxTokenUses bounds --max-uses: a token is for a handful of Macs, not for the Internet.
const maxTokenUses = 1000

// EnrollmentToken describes a token. The token itself and its hash are never part of it.
type EnrollmentToken struct {
	ID              uuid.UUID
	OrgID           uuid.UUID
	Label           string
	ExpiresAt       *time.Time // nil: never
	MaxUses         *int
	UsedCount       int
	RequireApproval bool
	RevokedAt       *time.Time
	CreatedAt       time.Time
}

func toToken(t store.EnrollmentToken) EnrollmentToken {
	var maxUses *int
	if t.MaxUses != nil {
		v := int(*t.MaxUses)
		maxUses = &v
	}
	return EnrollmentToken{
		ID: t.ID, OrgID: t.OrgID, Label: t.Label, ExpiresAt: t.ExpiresAt, MaxUses: maxUses,
		UsedCount: int(t.UsedCount), RequireApproval: t.RequireApproval, RevokedAt: t.RevokedAt, CreatedAt: t.CreatedAt,
	}
}

// CreateTokenParams are the inputs of CreateToken.
type CreateTokenParams struct {
	OrgID     uuid.UUID
	CreatedBy uuid.UUID
	Label     string
	// TTL is how long the token works; nil means it never expires.
	TTL             *time.Duration
	MaxUses         int
	RequireApproval bool
}

// CreateToken makes a token. The returned string is the only copy: the server keeps its SHA-256.
func (s *Service) CreateToken(ctx context.Context, p CreateTokenParams, by Actor) (string, EnrollmentToken, error) {
	if p.MaxUses < 1 || p.MaxUses > maxTokenUses {
		return "", EnrollmentToken{}, apperr.Invalid(fmt.Sprintf("Max uses must be between 1 and %d.", maxTokenUses))
	}
	var expires *time.Time
	if p.TTL != nil {
		if *p.TTL <= 0 {
			return "", EnrollmentToken{}, apperr.Invalid("TTL must be positive.")
		}
		t := s.clock.Now().Add(*p.TTL)
		expires = &t
	}
	token, hash := crypto.NewBase62Token(TokenPrefix)
	maxUses := int32(p.MaxUses) //nolint:gosec // bounded by maxTokenUses

	var out EnrollmentToken
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		row, err := s.q.WithTx(tx).CreateEnrollmentToken(ctx, store.CreateEnrollmentTokenParams{
			ID: ids.New(), OrgID: p.OrgID, TokenHash: hash, Label: cleanText(p.Label, maxLabelRunes),
			ExpiresAt: expires, MaxUses: &maxUses, RequireApproval: p.RequireApproval,
			CreatedBy: uuid.NullUUID{UUID: p.CreatedBy, Valid: p.CreatedBy != uuid.Nil}, CreatedAt: s.clock.Now(),
		})
		if err != nil {
			return fmt.Errorf("devices: create token: %w", err)
		}
		out = toToken(row)
		return s.audit.WithTx(tx).Record(ctx, by.entry(p.OrgID, auditsvc.ActionTokenCreated, "enrollment_token", row.ID, map[string]any{
			"max_uses": p.MaxUses, "require_approval": p.RequireApproval, "expires_at": expires,
		}))
	})
	if err != nil {
		return "", EnrollmentToken{}, err
	}
	return token, out, nil
}

// ListTokens returns the tokens of an organization, newest first.
func (s *Service) ListTokens(ctx context.Context, orgID uuid.UUID) ([]EnrollmentToken, error) {
	rows, err := s.q.ListEnrollmentTokens(ctx, orgID)
	if err != nil {
		return nil, fmt.Errorf("devices: list tokens: %w", err)
	}
	out := make([]EnrollmentToken, 0, len(rows))
	for _, r := range rows {
		out = append(out, toToken(r))
	}
	return out, nil
}

// RevokeToken stops a token from being used and ends the access of the devices it enrolled
// (ADR-0016): they are revoked and their agents disconnected. Revoking a revoked token succeeds and
// repeats the device revocation, like Revoke.
func (s *Service) RevokeToken(ctx context.Context, orgID, id uuid.UUID, by Actor) error {
	var devices []uuid.UUID
	err := db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		now := s.clock.Now()
		n, err := q.RevokeEnrollmentToken(ctx, store.RevokeEnrollmentTokenParams{OrgID: orgID, ID: id, Now: &now})
		if err != nil {
			return fmt.Errorf("devices: revoke token: %w", err)
		}
		if n == 0 {
			if _, err := q.GetEnrollmentToken(ctx, store.GetEnrollmentTokenParams{OrgID: orgID, ID: id}); db.IsNotFound(err) {
				return apperr.ErrNotFound
			} else if err != nil {
				return fmt.Errorf("devices: get token: %w", err)
			}
		}
		devices, err = q.RevokeDevicesOfToken(ctx, store.RevokeDevicesOfTokenParams{OrgID: orgID, TokenID: uuid.NullUUID{UUID: id, Valid: true}, Now: &now})
		if err != nil {
			return fmt.Errorf("devices: revoke devices of token: %w", err)
		}
		rec := s.audit.WithTx(tx)
		for _, d := range devices {
			if err := notifyRevoked(ctx, tx, orgID, d); err != nil {
				return err
			}
			if err := rec.Record(ctx, by.entry(orgID, auditsvc.ActionDeviceRevoked, "device", d, map[string]any{"token_id": id})); err != nil {
				return err //nolint:wrapcheck // already prefixed
			}
		}
		if n == 0 {
			return nil
		}
		return rec.Record(ctx, by.entry(orgID, auditsvc.ActionTokenRevoked, "enrollment_token", id, map[string]any{"devices_revoked": len(devices)}))
	})
	if err != nil {
		return err
	}
	for _, d := range devices {
		s.bus.Publish(ctx, TopicDeviceRevoked, RevokedEvent{OrgID: orgID, DeviceID: d})
	}
	return nil
}

// TokenDurations are the lifetimes a user may choose for an access token; nil means never.
var TokenDurations = map[string]*time.Duration{
	"1h": durationPtr(time.Hour), "1d": durationPtr(24 * time.Hour), "7d": durationPtr(7 * 24 * time.Hour),
	"30d": durationPtr(30 * 24 * time.Hour), "90d": durationPtr(90 * 24 * time.Hour),
	"180d": durationPtr(180 * 24 * time.Hour), "1y": durationPtr(365 * 24 * time.Hour), "never": nil,
}

func durationPtr(d time.Duration) *time.Duration { return &d }

// CreateAccessToken makes a token for one Mac from the web (ADR-0016): one use, no approval, and
// the chosen lifetime bounds the access of the Mac that uses it.
func (s *Service) CreateAccessToken(ctx context.Context, orgID, userID uuid.UUID, label, duration string, by Actor) (string, AccessToken, error) {
	ttl, ok := TokenDurations[duration]
	if !ok {
		return "", AccessToken{}, apperr.Invalid("Unknown token duration.")
	}
	token, t, err := s.CreateToken(ctx, CreateTokenParams{
		OrgID: orgID, CreatedBy: userID, Label: label, TTL: ttl, MaxUses: 1,
	}, by)
	if err != nil {
		return "", AccessToken{}, err
	}
	return token, AccessToken{EnrollmentToken: t, Status: TokenUnused}, nil
}

// TokenStatus is what the web shows for a token.
type TokenStatus string

// Token statuses.
const (
	TokenUnused  TokenStatus = "unused"
	TokenActive  TokenStatus = "active"
	TokenExpired TokenStatus = "expired"
	TokenRevoked TokenStatus = "revoked"
)

// AccessToken is a token with the device it enrolled.
type AccessToken struct {
	EnrollmentToken
	Status     TokenStatus
	DeviceID   *uuid.UUID
	DeviceName string
}

// ListAccessTokens returns the organization's tokens, newest first, with their device and status.
func (s *Service) ListAccessTokens(ctx context.Context, orgID uuid.UUID) ([]AccessToken, error) {
	rows, err := s.q.ListEnrollmentTokensWithDevice(ctx, orgID)
	if err != nil {
		return nil, fmt.Errorf("devices: list tokens: %w", err)
	}
	now := s.clock.Now()
	out := make([]AccessToken, 0, len(rows))
	for _, r := range rows {
		t := toToken(store.EnrollmentToken{
			ID: r.ID, OrgID: r.OrgID, Label: r.Label, ExpiresAt: r.ExpiresAt, MaxUses: r.MaxUses,
			UsedCount: r.UsedCount, RequireApproval: r.RequireApproval, RevokedAt: r.RevokedAt, CreatedAt: r.CreatedAt,
		})
		at := AccessToken{EnrollmentToken: t}
		if r.DeviceID.Valid {
			id := r.DeviceID.UUID
			at.DeviceID = &id
			if r.DeviceName != nil {
				at.DeviceName = *r.DeviceName
			}
		}
		switch {
		case t.RevokedAt != nil:
			at.Status = TokenRevoked
		case t.ExpiresAt != nil && !now.Before(*t.ExpiresAt):
			at.Status = TokenExpired
		case t.UsedCount > 0:
			at.Status = TokenActive
		default:
			at.Status = TokenUnused
		}
		out = append(out, at)
	}
	return out, nil
}

// Why a token is refused. Clients only ever see token_invalid; the reason goes to the audit log.
const (
	reasonUnknown   = "unknown"
	reasonRevoked   = "revoked"
	reasonExpired   = "expired"
	reasonExhausted = "exhausted"
)

// ErrTokenInvalid is what the enrollment endpoints answer for every refused token: unknown,
// revoked, expired and used up look the same from outside.
var ErrTokenInvalid = apperr.New(apperr.KindNotFound, "token_invalid", "The enrollment token is not valid.")

type tokenState struct {
	expiresAt *time.Time
	maxUses   *int32
	usedCount int32
	revokedAt *time.Time
}

// refusal returns why the token cannot be used at now, or "" when it can.
func (t tokenState) refusal(now time.Time) string {
	switch {
	case t.revokedAt != nil:
		return reasonRevoked
	case t.expiresAt != nil && !now.Before(*t.expiresAt):
		return reasonExpired
	case t.maxUses != nil && t.usedCount >= *t.maxUses:
		return reasonExhausted
	}
	return ""
}

// tokenPrefix is the part of a token that may appear in a log (CLAUDE.md §7.3).
func tokenPrefix(token string) string {
	r := []rune(token)
	if len(r) > 6 {
		r = r[:6]
	}
	return strings.ToValidUTF8(string(r), "?")
}
