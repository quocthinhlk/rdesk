// Package service holds the identity rules: passwords, TOTP, recovery codes and web sessions.
package service

import (
	"context"
	"fmt"
	"net/netip"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/identity/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
	tenancysvc "github.com/quocthinhlk/rdesk/server/internal/tenancy/service"
)

// Errors returned to clients. They never say whether a username exists.
var (
	ErrInvalidCredentials = apperr.New(apperr.KindUnauthenticated, "invalid_credentials", "Invalid username or password.")
	ErrTOTPInvalid        = apperr.New(apperr.KindUnauthenticated, "totp_invalid", "Invalid code.")
)

// SessionTokenPrefix starts every web-session token.
const SessionTokenPrefix = "rds_"

// Config tunes the service.
type Config struct {
	IdleTTL     time.Duration
	AbsoluteTTL time.Duration
	// PreMFATTL is the life of the session between the password and the TOTP step.
	PreMFATTL time.Duration
	// TouchInterval limits last_seen_at updates.
	TouchInterval time.Duration
	LoginRate     config.Rate
	// LockThreshold consecutive failures lock the account for LockDuration.
	LockThreshold int
	LockDuration  time.Duration
	Password      PasswordParams
	// HashConcurrency bounds parallel Argon2id runs (each takes Password.MemoryKiB).
	HashConcurrency int
	Issuer          string
}

// DefaultConfig returns the production settings for the given configuration.
func DefaultConfig(c *config.Config) Config {
	return Config{
		IdleTTL:         c.SessionIdleTTL,
		AbsoluteTTL:     c.SessionAbsoluteTTL,
		PreMFATTL:       5 * time.Minute,
		TouchInterval:   time.Minute,
		LoginRate:       c.LoginRateLimit,
		LockThreshold:   10,
		LockDuration:    15 * time.Minute,
		Password:        DefaultPasswordParams,
		HashConcurrency: 4,
		Issuer:          "RDesk",
	}
}

// DB is what the service needs from the pool.
type DB interface {
	store.DBTX
	db.Beginner
}

// Service is the identity service.
type Service struct {
	cfg     Config
	db      DB
	q       *store.Queries
	clock   clock.Clock
	sealer  *crypto.Sealer
	tenancy *tenancysvc.Service
	audit   *auditsvc.Recorder
	hasher  *hasher
	ipRate  ratelimit.Limiter
	accRate ratelimit.Limiter
	// orgDevices disconnects an organization's Macs before account deletion.
	orgDevices OrgDevices
}

// New builds the service.
func New(cfg Config, pool DB, clk clock.Clock, sealer *crypto.Sealer, tenancy *tenancysvc.Service, audit *auditsvc.Recorder) (*Service, error) {
	h, err := newHasher(cfg.Password, cfg.HashConcurrency)
	if err != nil {
		return nil, err
	}
	return &Service{
		cfg: cfg, db: pool, q: store.New(pool), clock: clk, sealer: sealer, tenancy: tenancy, audit: audit,
		hasher:  h,
		ipRate:  ratelimit.NewTokenBucket(clk, cfg.LoginRate.Count, cfg.LoginRate.Period),
		accRate: ratelimit.NewTokenBucket(clk, cfg.LoginRate.Count, cfg.LoginRate.Period),
	}, nil
}

// RequestMeta describes the HTTP client.
type RequestMeta struct {
	IP        netip.Addr
	UserAgent string
}

// Me is the signed-in user and organization.
type Me struct {
	UserID             uuid.UUID
	Username           string
	Email              *string
	PlatformAdmin      bool
	MustChangePassword bool
	OrgID              uuid.UUID
	OrgName            string
}

// LoginResult is the pre-MFA session and the second step it allows.
type LoginResult struct {
	SessionToken
	// TOTPSetupRequired: the account has no TOTP yet and must set it up instead of entering a code.
	TOTPSetupRequired bool
}

// SessionToken is a new web-session token for the cookie.
type SessionToken struct {
	Token     string
	ExpiresAt time.Time
}

func normalizeEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

// NormalizeUsername is how usernames are compared and stored.
func NormalizeUsername(username string) string { return strings.ToLower(strings.TrimSpace(username)) }

// limit applies the per-IP and per-account rate limits shared by both login steps.
func (s *Service) limit(meta RequestMeta, account string) error {
	if ok, wait := s.ipRate.Allow("ip:" + meta.IP.String()); !ok {
		return apperr.RateLimited(wait)
	}
	if ok, wait := s.accRate.Allow("acct:" + account); !ok {
		return apperr.RateLimited(wait)
	}
	return nil
}

func (s *Service) record(ctx context.Context, e auditsvc.Entry) {
	if err := s.audit.Record(ctx, e); err != nil {
		log.FromContext(ctx).ErrorContext(ctx, "audit failed", "action", e.Action, "error", err)
	}
}

// Login checks username and password and returns a session that only allows the TOTP step, or
// the TOTP setup for an account that has none yet.
func (s *Service) Login(ctx context.Context, username, password string, meta RequestMeta) (LoginResult, error) {
	username = NormalizeUsername(username)
	if err := s.limit(meta, username); err != nil {
		return LoginResult{}, err
	}
	fail := func(orgID, userID uuid.UUID, reason string) (LoginResult, error) {
		actor := auditsvc.ActorAnonymous
		if userID != uuid.Nil {
			actor = auditsvc.ActorUser
		}
		s.record(ctx, auditsvc.Entry{
			OrgID: orgID, ActorType: actor, ActorID: userID, Action: auditsvc.ActionLoginFailure,
			IP: meta.IP, Metadata: map[string]any{"reason": reason},
		})
		return LoginResult{}, ErrInvalidCredentials
	}

	u, err := s.q.GetUserByUsername(ctx, username)
	if db.IsNotFound(err) {
		// Same work as for a real user, so timing does not reveal the username.
		_, _ = s.hasher.verify(ctx, password, s.hasher.dummy)
		return fail(uuid.Nil, uuid.Nil, "unknown_user")
	}
	if err != nil {
		return LoginResult{}, fmt.Errorf("identity: login: %w", err)
	}
	ok, err := s.hasher.verify(ctx, password, u.PasswordHash)
	if err != nil {
		return LoginResult{}, err
	}

	now := s.clock.Now()
	m, err := s.primaryMembership(ctx, u.ID)
	if err != nil {
		return LoginResult{}, err
	}
	switch {
	case u.DisabledAt != nil:
		return fail(m.OrgID, u.ID, "disabled")
	case u.LockedUntil != nil && u.LockedUntil.After(now):
		return fail(m.OrgID, u.ID, "locked")
	case !ok:
		s.countFailure(ctx, u.ID, m.OrgID, meta)
		return fail(m.OrgID, u.ID, "bad_password")
	case m.OrgID == uuid.Nil:
		return fail(m.OrgID, u.ID, "no_organization")
	}

	if s.hasher.needsRehash(u.PasswordHash) {
		if h, err := s.hasher.hash(ctx, password); err == nil {
			if err := s.q.RehashPassword(ctx, store.RehashPasswordParams{ID: u.ID, PasswordHash: h}); err != nil {
				log.FromContext(ctx).WarnContext(ctx, "password rehash failed", "error", err)
			}
		}
	}
	// Setting TOTP up takes longer than typing a code: scanning, then the first code.
	ttl := s.cfg.PreMFATTL
	if !u.TotpEnabled {
		ttl *= 3
	}
	tok, err := s.createSession(ctx, s.q, u.ID, m.OrgID, false, now.Add(ttl), meta)
	if err != nil {
		return LoginResult{}, err
	}
	return LoginResult{SessionToken: tok, TOTPSetupRequired: !u.TotpEnabled}, nil
}

// primaryMembership returns the user's first organization; Phase 1 users have exactly one.
func (s *Service) primaryMembership(ctx context.Context, userID uuid.UUID) (tenancysvc.Membership, error) {
	ms, err := s.tenancy.MembershipsOfUser(ctx, userID)
	if err != nil || len(ms) == 0 {
		return tenancysvc.Membership{}, err
	}
	return ms[0], nil
}

// countFailure adds one failure and locks the account at the threshold.
func (s *Service) countFailure(ctx context.Context, userID, orgID uuid.UUID, meta RequestMeta) {
	now := s.clock.Now()
	locked, err := s.q.RecordAuthFailure(ctx, store.RecordAuthFailureParams{
		ID: userID, Threshold: int32(s.cfg.LockThreshold), LockUntil: now.Add(s.cfg.LockDuration), Now: now, //nolint:gosec // small constant
	})
	if err != nil {
		log.FromContext(ctx).ErrorContext(ctx, "record auth failure", "error", err)
		return
	}
	if locked {
		s.record(ctx, auditsvc.Entry{
			OrgID: orgID, ActorType: auditsvc.ActorUser, ActorID: userID, Action: auditsvc.ActionLocked,
			TargetType: "user", TargetID: userID, IP: meta.IP,
			Metadata: map[string]any{"until": now.Add(s.cfg.LockDuration).Format(time.RFC3339)},
		})
	}
}

func (s *Service) createSession(ctx context.Context, q *store.Queries, userID, orgID uuid.UUID, mfa bool,
	expires time.Time, meta RequestMeta) (SessionToken, error) {
	token, hash := crypto.NewToken(SessionTokenPrefix)
	params := store.CreateWebSessionParams{
		ID: ids.New(), TokenHash: hash, UserID: userID, OrgID: orgID, MfaPassed: mfa,
		CreatedAt: s.clock.Now(), ExpiresAt: expires,
	}
	if meta.IP.IsValid() {
		ip := meta.IP
		params.IP = &ip
	}
	if ua := truncate(meta.UserAgent, 512); ua != "" {
		params.UserAgent = &ua
	}
	if err := q.CreateWebSession(ctx, params); err != nil {
		return SessionToken{}, fmt.Errorf("identity: create session: %w", err)
	}
	return SessionToken{Token: token, ExpiresAt: expires}, nil
}

// VerifySecondFactor checks a TOTP or recovery code for the pre-MFA session p. On success the old
// session is revoked and a new token, fully signed in, is returned (no session fixation).
func (s *Service) VerifySecondFactor(ctx context.Context, p authz.Principal, code string, meta RequestMeta) (SessionToken, Me, error) {
	if p.MFAPassed {
		return SessionToken{}, Me{}, apperr.Invalid("The session is already signed in.")
	}
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return SessionToken{}, Me{}, fmt.Errorf("identity: second factor: %w", err)
	}
	if err := s.limit(meta, u.Username); err != nil {
		return SessionToken{}, Me{}, err
	}
	if !u.TotpEnabled {
		return SessionToken{}, Me{}, ErrTOTPSetupRequired
	}
	now := s.clock.Now()
	if u.LockedUntil != nil && u.LockedUntil.After(now) {
		s.record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionTOTPFailure,
			IP: meta.IP, Metadata: map[string]any{"reason": "locked"},
		})
		return SessionToken{}, Me{}, ErrTOTPInvalid
	}

	method, ok, err := s.checkCode(ctx, u, strings.TrimSpace(code), now)
	if err != nil {
		return SessionToken{}, Me{}, err
	}
	if !ok {
		s.record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionTOTPFailure,
			IP: meta.IP, Metadata: map[string]any{"method": method},
		})
		s.countFailure(ctx, u.ID, p.OrgID, meta)
		return SessionToken{}, Me{}, ErrTOTPInvalid
	}

	var tok SessionToken
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		tok, err = s.finishSignIn(ctx, q, p, u.ID, now, meta)
		return err
	})
	if err != nil {
		return SessionToken{}, Me{}, err
	}
	s.record(ctx, auditsvc.Entry{
		OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionLoginSuccess,
		IP: meta.IP, Metadata: map[string]any{"method": method},
	})
	me, err := s.Me(ctx, authz.Principal{UserID: u.ID, OrgID: p.OrgID})
	return tok, me, err
}

// finishSignIn replaces the pre-MFA session p with a fully signed-in one, inside the caller's
// transaction. A concurrent request that already replaced p makes it fail (no double sign-in).
func (s *Service) finishSignIn(ctx context.Context, q *store.Queries, p authz.Principal, userID uuid.UUID,
	now time.Time, meta RequestMeta) (SessionToken, error) {
	n, err := q.RevokeWebSession(ctx, store.RevokeWebSessionParams{OrgID: p.OrgID, ID: p.SessionID, Now: &now})
	if err != nil {
		return SessionToken{}, fmt.Errorf("identity: revoke pre-MFA session: %w", err)
	}
	if n == 0 {
		return SessionToken{}, apperr.ErrUnauthenticated
	}
	if err := q.RecordLoginSuccess(ctx, store.RecordLoginSuccessParams{ID: userID, Now: &now}); err != nil {
		return SessionToken{}, fmt.Errorf("identity: login success: %w", err)
	}
	return s.createSession(ctx, q, userID, p.OrgID, true, now.Add(s.cfg.AbsoluteTTL), meta)
}

// checkCode accepts a TOTP code once per step, or consumes a recovery code.
func (s *Service) checkCode(ctx context.Context, u store.User, code string, now time.Time) (method string, ok bool, err error) {
	if totpPattern.MatchString(code) {
		secret, err := s.sealer.Open(u.TotpSecretEnc, u.ID[:])
		if err != nil {
			return "totp", false, fmt.Errorf("identity: TOTP secret: %w", err)
		}
		step, match := matchTOTP(secret, code, now)
		if !match {
			return "totp", false, nil
		}
		n, err := s.q.AdvanceTOTPStep(ctx, store.AdvanceTOTPStepParams{ID: u.ID, Step: step})
		if err != nil {
			return "totp", false, fmt.Errorf("identity: TOTP step: %w", err)
		}
		// n == 0: this step or a later one was already used, so the code is a replay.
		return "totp", n == 1, nil
	}
	if norm, valid := normalizeRecoveryCode(code); valid {
		n, err := s.q.ConsumeRecoveryCode(ctx, store.ConsumeRecoveryCodeParams{ID: u.ID, CodeHash: hashRecoveryCode(norm)})
		if err != nil {
			return "recovery", false, fmt.Errorf("identity: recovery code: %w", err)
		}
		return "recovery", n == 1, nil
	}
	return "malformed", false, nil
}

// Authenticate resolves a session token. Pre-MFA sessions are returned with MFAPassed false; the
// caller decides which operations they may use.
func (s *Service) Authenticate(ctx context.Context, token string) (authz.Principal, error) {
	if !strings.HasPrefix(token, SessionTokenPrefix) {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	row, err := s.q.GetWebSessionByTokenHash(ctx, crypto.HashToken(token))
	if db.IsNotFound(err) {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	if err != nil {
		return authz.Principal{}, fmt.Errorf("identity: session: %w", err)
	}
	now := s.clock.Now()
	switch {
	case row.RevokedAt != nil, row.UserDisabledAt != nil, !now.Before(row.ExpiresAt):
		return authz.Principal{}, apperr.ErrUnauthenticated
	case row.MfaPassed && now.Sub(row.LastSeenAt) >= s.cfg.IdleTTL:
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	if now.Sub(row.LastSeenAt) >= s.cfg.TouchInterval {
		if err := s.q.TouchWebSession(ctx, store.TouchWebSessionParams{OrgID: row.OrgID, ID: row.ID, Now: now}); err != nil {
			log.FromContext(ctx).WarnContext(ctx, "touch session failed", "error", err)
		}
	}
	return authz.Principal{
		UserID: row.UserID, OrgID: row.OrgID, SessionID: row.ID, MFAPassed: row.MfaPassed,
		PlatformAdmin: row.IsPlatformAdmin, MustChangePassword: row.MustChangePassword,
	}, nil
}

// Logout revokes the caller's session.
func (s *Service) Logout(ctx context.Context, p authz.Principal, meta RequestMeta) error {
	now := s.clock.Now()
	if _, err := s.q.RevokeWebSession(ctx, store.RevokeWebSessionParams{OrgID: p.OrgID, ID: p.SessionID, Now: &now}); err != nil {
		return fmt.Errorf("identity: logout: %w", err)
	}
	s.record(ctx, auditsvc.Entry{
		OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: p.UserID, Action: auditsvc.ActionLogout, IP: meta.IP,
	})
	return nil
}

// Me returns the caller's user and organization. The membership check keeps a principal from
// reading an organization it does not belong to.
func (s *Service) Me(ctx context.Context, p authz.Principal) (Me, error) {
	m, err := s.tenancy.GetMembership(ctx, p.OrgID, p.UserID)
	if err != nil {
		return Me{}, err //nolint:wrapcheck // apperr from tenancy passes through
	}
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return Me{}, fmt.Errorf("identity: me: %w", err)
	}
	return Me{
		UserID: u.ID, Username: u.Username, Email: u.Email, PlatformAdmin: u.IsPlatformAdmin,
		MustChangePassword: u.MustChangePassword, OrgID: m.OrgID, OrgName: m.OrgName,
	}, nil
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n]
}

// ConfirmTOTP asks a signed-in user for a fresh TOTP code before a sensitive action, such as taking
// over a session (CLAUDE.md §7.2). Only a TOTP code counts, not a recovery code. Like the login
// step it is rate limited, counts failures toward the account lock and never accepts a code twice.
func (s *Service) ConfirmTOTP(ctx context.Context, p authz.Principal, code string, meta RequestMeta) error {
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return fmt.Errorf("identity: confirm TOTP: %w", err)
	}
	if err := s.limit(meta, u.Username); err != nil {
		return err
	}
	now := s.clock.Now()
	fail := func(reason string) error {
		s.record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionTOTPFailure,
			IP: meta.IP, Metadata: map[string]any{"reason": reason, "purpose": "confirm"},
		})
		return ErrTOTPInvalid
	}
	if u.LockedUntil != nil && u.LockedUntil.After(now) {
		return fail("locked")
	}
	code = strings.TrimSpace(code)
	if !totpPattern.MatchString(code) {
		return fail("malformed")
	}
	_, ok, err := s.checkCode(ctx, u, code, now)
	if err != nil {
		return err
	}
	if !ok {
		s.countFailure(ctx, u.ID, p.OrgID, meta)
		return fail("wrong")
	}
	return nil
}
