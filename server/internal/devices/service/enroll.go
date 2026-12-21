package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/devices/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
)

// Accepted values of the enrollment request.
const (
	KeyAlgP256    = "ecdsa-p256"
	PlatformMacOS = "macos"
)

// Bounds of the token string; the real ones are 47 characters.
const (
	minTokenLen = 16
	maxTokenLen = 256
)

// Preview is what the Mac app shows before it creates a key.
type Preview struct {
	OrgName       string
	AccountMasked string
	// ExpiresAt is when the device's access will end (ADR-0016); nil: never.
	ExpiresAt *time.Time
}

// EnrollInput is the enrollment request.
type EnrollInput struct {
	Token        string
	PublicKey    []byte // SubjectPublicKeyInfo, DER
	KeyAlg       string
	DeviceName   string
	Platform     string
	OSVersion    string
	AgentVersion string
}

// EnrollResult is the outcome of Enroll.
type EnrollResult struct {
	DeviceID uuid.UUID
	Status   Status
}

func (s *Service) limitEnroll(meta RequestMeta) error {
	if ok, wait := s.enrollRate.Allow("enroll:" + meta.IP.String()); !ok {
		return apperr.RateLimited(wait)
	}
	return nil
}

func checkTokenShape(token string) error {
	if n := len(token); n < minTokenLen || n > maxTokenLen {
		return apperr.Invalid("The enrollment token is malformed.")
	}
	return nil
}

// PreviewEnrollment tells who a valid token belongs to. It does not use the token up.
func (s *Service) PreviewEnrollment(ctx context.Context, token string, meta RequestMeta) (Preview, error) {
	if err := s.limitEnroll(meta); err != nil {
		return Preview{}, err
	}
	if err := checkTokenShape(token); err != nil {
		return Preview{}, err
	}
	row, err := s.q.PreviewEnrollmentToken(ctx, crypto.HashToken(token))
	if db.IsNotFound(err) {
		s.rejected(ctx, uuid.Nil, token, reasonUnknown, "preview", meta)
		return Preview{}, ErrTokenInvalid
	}
	if err != nil {
		return Preview{}, fmt.Errorf("devices: preview: %w", err)
	}
	st := tokenState{expiresAt: row.ExpiresAt, maxUses: row.MaxUses, usedCount: row.UsedCount, revokedAt: row.RevokedAt}
	if reason := st.refusal(s.clock.Now()); reason != "" {
		s.rejected(ctx, row.OrgID, token, reason, "preview", meta)
		return Preview{}, ErrTokenInvalid
	}
	return Preview{OrgName: row.OrgName, AccountMasked: MaskUsername(row.CreatorUsername), ExpiresAt: row.ExpiresAt}, nil
}

// errRefused carries a refusal out of the transaction, which rolls back, so that the audit entry
// is written afterwards and survives.
type errRefused struct {
	orgID  uuid.UUID
	reason string
}

func (e *errRefused) Error() string { return "enrollment token refused: " + e.reason }

// Enroll registers a device. One transaction locks the token row, checks it, counts the use and
// creates the device, so N parallel requests on a token with N-1 uses left produce exactly one
// device.
func (s *Service) Enroll(ctx context.Context, in EnrollInput, meta RequestMeta) (EnrollResult, error) {
	if err := s.limitEnroll(meta); err != nil {
		return EnrollResult{}, err
	}
	if err := checkTokenShape(in.Token); err != nil {
		return EnrollResult{}, err
	}
	name, osVersion, agentVersion, err := validateEnrollment(in)
	if err != nil {
		return EnrollResult{}, err
	}

	var res EnrollResult
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		t, err := q.LockEnrollmentTokenByHash(ctx, crypto.HashToken(in.Token))
		if db.IsNotFound(err) {
			return &errRefused{reason: reasonUnknown}
		}
		if err != nil {
			return fmt.Errorf("devices: lock token: %w", err)
		}
		st := tokenState{expiresAt: t.ExpiresAt, maxUses: t.MaxUses, usedCount: t.UsedCount, revokedAt: t.RevokedAt}
		if reason := st.refusal(s.clock.Now()); reason != "" {
			return &errRefused{orgID: t.OrgID, reason: reason}
		}
		if err := q.IncrementEnrollmentTokenUse(ctx, store.IncrementEnrollmentTokenUseParams{OrgID: t.OrgID, ID: t.ID}); err != nil {
			return fmt.Errorf("devices: count token use: %w", err)
		}
		status := StatusActive
		if t.RequireApproval {
			status = StatusPending
		}
		d, err := q.CreateDevice(ctx, store.CreateDeviceParams{
			ID: ids.New(), OrgID: t.OrgID, Name: name, Platform: in.Platform, OsVersion: osVersion,
			AgentVersion: agentVersion, PublicKey: in.PublicKey, KeyAlg: in.KeyAlg, Status: string(status),
			EnrolledViaTokenID: uuid.NullUUID{UUID: t.ID, Valid: true}, AccessExpiresAt: t.ExpiresAt,
			CreatedAt: s.clock.Now(),
		})
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return apperr.Invalid("This public key is already enrolled.")
		}
		if err != nil {
			return fmt.Errorf("devices: create device: %w", err)
		}
		rec := s.audit.WithTx(tx)
		device := Actor{Type: auditsvc.ActorDevice, ID: d.ID, IP: meta.IP, Via: "api"}
		if err := rec.Record(ctx, device.entry(t.OrgID, auditsvc.ActionTokenUsed, "enrollment_token", t.ID, map[string]any{
			"used_count": t.UsedCount + 1,
		})); err != nil {
			return err //nolint:wrapcheck // already prefixed
		}
		res = EnrollResult{DeviceID: d.ID, Status: status}
		return rec.Record(ctx, device.entry(t.OrgID, auditsvc.ActionDeviceEnrolled, "device", d.ID, map[string]any{
			"status": string(status), "token_id": t.ID,
		}))
	})
	var refused *errRefused
	if errors.As(err, &refused) {
		s.rejected(ctx, refused.orgID, in.Token, refused.reason, "enroll", meta)
		return EnrollResult{}, ErrTokenInvalid
	}
	if err != nil {
		return EnrollResult{}, err
	}
	return res, nil
}

// rejected writes token.rejected. The token itself is never logged, only its first 6 characters.
func (s *Service) rejected(ctx context.Context, orgID uuid.UUID, token, reason, op string, meta RequestMeta) {
	s.record(ctx, auditsvc.Entry{
		OrgID: orgID, ActorType: auditsvc.ActorAnonymous, Action: auditsvc.ActionTokenRejected, IP: meta.IP,
		Metadata: map[string]any{"reason": reason, "op": op, "token_prefix": tokenPrefix(token)},
	})
}

// validateEnrollment checks the fields of the request and returns the cleaned text fields.
func validateEnrollment(in EnrollInput) (name, osVersion, agentVersion string, err error) {
	if in.KeyAlg != KeyAlgP256 {
		return "", "", "", apperr.Invalid("Only key_alg ecdsa-p256 is supported.")
	}
	if in.Platform != PlatformMacOS {
		return "", "", "", apperr.Invalid("Only platform macos is supported.")
	}
	if _, kerr := ParsePublicKey(in.PublicKey); kerr != nil {
		return "", "", "", apperr.Invalid(kerr.Error())
	}
	name = cleanText(in.DeviceName, maxNameRunes)
	if name == "" {
		return "", "", "", apperr.Invalid("Device name must not be empty.")
	}
	return name, cleanText(in.OSVersion, maxVersionRunes), cleanText(in.AgentVersion, maxVersionRunes), nil
}

// MaskUsername hides most of a username: "thinh" becomes "t***h", "ab" becomes "a***".
func MaskUsername(username string) string {
	r := []rune(username)
	switch {
	case len(r) == 0:
		return "***"
	case len(r) < 3:
		return string(r[0]) + "***"
	}
	return string(r[0]) + "***" + string(r[len(r)-1])
}

// MaskEmail hides most of an address: "thinh@gmail.com" becomes "t***@gmail.com". The domain stays,
// as it tells the user which account the token belongs to.
func MaskEmail(email string) string {
	local, domain, ok := strings.Cut(email, "@")
	if !ok || local == "" || domain == "" {
		return "***"
	}
	first := []rune(local)[0]
	return string(first) + "***@" + domain
}
