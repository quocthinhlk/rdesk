package service

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/identity/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	tenancysvc "github.com/quocthinhlk/rdesk/server/internal/tenancy/service"
)

// Seeded platform administrator (ADR-0015). The password is only good for the first sign-in:
// must_change_password forces a new one, and TOTP must be set up before anything else.
const (
	SeedAdminUsername = "admin"
	SeedAdminPassword = "123456" //nolint:gosec // documented default, must be changed at first sign-in
	seedAdminOrgName  = "Administration"
)

var usernamePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{1,63}$`)

// ErrUsernameTaken answers a create with a username already in use.
var ErrUsernameTaken = apperr.New(apperr.KindConflict, "username_taken", "This username is already taken.")

var errNotAdmin = apperr.New(apperr.KindForbidden, "forbidden", "Only the platform administrator may do this.")

// errProtected refuses admin operations on the platform administrator account itself.
var errProtected = apperr.New(apperr.KindForbidden, "forbidden",
	"The platform administrator account cannot be changed here; use your own settings.")

func checkUsername(username string) (string, error) {
	u := NormalizeUsername(username)
	if !usernamePattern.MatchString(u) {
		return "", apperr.Invalid("Username must be 2 to 64 characters: a-z, 0-9, '.', '-', '_', starting with a letter or digit.")
	}
	return u, nil
}

func checkEmail(email *string) (*string, error) {
	if email == nil {
		return nil, nil
	}
	e := normalizeEmail(*email)
	if e == "" {
		return nil, nil
	}
	if len(e) < 3 || len(e) > 254 || !containsAt(e) {
		return nil, apperr.Invalid("Email is not valid.")
	}
	return &e, nil
}

func containsAt(s string) bool {
	for i := 1; i < len(s)-1; i++ {
		if s[i] == '@' {
			return true
		}
	}
	return false
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

// newAccount is one user with an organization of its own, as owner.
type newAccount struct {
	orgName       string
	username      string
	email         *string
	passwordHash  string
	platformAdmin bool
	mustChange    bool
	enrollment    *Enrollment // nil: the user sets TOTP up at the first sign-in
}

func (s *Service) createAccount(ctx context.Context, tx pgx.Tx, a newAccount) (orgID, userID uuid.UUID, err error) {
	org, err := s.tenancy.WithTx(tx).CreateOrg(ctx, a.orgName)
	if err != nil {
		return uuid.Nil, uuid.Nil, err //nolint:wrapcheck // apperr passes through
	}
	userID = ids.New()
	params := store.CreateUserParams{
		ID: userID, Username: a.username, Email: a.email, PasswordHash: a.passwordHash,
		RecoveryCodesHash: [][]byte{}, IsPlatformAdmin: a.platformAdmin, MustChangePassword: a.mustChange,
		CreatedAt: s.clock.Now(),
	}
	if a.enrollment != nil {
		params.TotpSecretEnc = s.sealer.Seal(a.enrollment.Secret, userID[:])
		params.TotpEnabled = true
		params.RecoveryCodesHash = a.enrollment.recoveryHash
	}
	_, err = s.q.WithTx(tx).CreateUser(ctx, params)
	if isUniqueViolation(err) {
		return uuid.Nil, uuid.Nil, ErrUsernameTaken
	}
	if err != nil {
		return uuid.Nil, uuid.Nil, fmt.Errorf("identity: create user: %w", err)
	}
	if err := s.tenancy.WithTx(tx).AddMember(ctx, org.ID, userID, tenancysvc.RoleOwner); err != nil {
		return uuid.Nil, uuid.Nil, err //nolint:wrapcheck // apperr passes through
	}
	return org.ID, userID, nil
}

// --- seed ---------------------------------------------------------------------------------------

// EnsurePlatformAdmin creates the platform administrator admin/123456 when there is none. It
// reports whether it created one. `serve` calls it at start-up.
func (s *Service) EnsurePlatformAdmin(ctx context.Context) (bool, error) {
	has, err := s.q.HasPlatformAdmin(ctx)
	if err != nil {
		return false, fmt.Errorf("identity: check platform admin: %w", err)
	}
	if has {
		return false, nil
	}
	hash, err := s.hasher.hash(ctx, SeedAdminPassword)
	if err != nil {
		return false, err
	}
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		orgID, userID, err := s.createAccount(ctx, tx, newAccount{
			orgName: seedAdminOrgName, username: SeedAdminUsername, passwordHash: hash,
			platformAdmin: true, mustChange: true,
		})
		if err != nil {
			return err
		}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: orgID, ActorType: auditsvc.ActorSystem, Action: auditsvc.ActionUserCreated,
			TargetType: "user", TargetID: userID, Metadata: map[string]any{"via": "seed", "platform_admin": true},
		})
	})
	if errors.Is(err, ErrUsernameTaken) {
		// A regular account already uses the name: leave it alone and report the problem.
		return false, fmt.Errorf("identity: seed platform admin: username %q is taken by a regular account", SeedAdminUsername)
	}
	return err == nil, err
}

// --- CLI ----------------------------------------------------------------------------------------

// BootstrapResult identifies what Bootstrap created.
type BootstrapResult struct {
	OrgID  uuid.UUID
	UserID uuid.UUID
}

// Bootstrap creates an organization and its owner with a confirmed TOTP enrollment, in one
// transaction. The CLI calls it after the user typed a valid code from e; e.Account is the username.
func (s *Service) Bootstrap(ctx context.Context, orgName, password string, e *Enrollment) (BootstrapResult, error) {
	username, err := checkUsername(e.Account)
	if err != nil {
		return BootstrapResult{}, err
	}
	if err := checkPasswordPolicy(password); err != nil {
		return BootstrapResult{}, apperr.Invalid(err.Error())
	}
	hash, err := s.hasher.hash(ctx, password)
	if err != nil {
		return BootstrapResult{}, err
	}
	var res BootstrapResult
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		orgID, userID, err := s.createAccount(ctx, tx, newAccount{
			orgName: orgName, username: username, passwordHash: hash, enrollment: e,
		})
		if err != nil {
			return err
		}
		res = BootstrapResult{OrgID: orgID, UserID: userID}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: orgID, ActorType: auditsvc.ActorSystem, Action: auditsvc.ActionUserCreated,
			TargetType: "user", TargetID: userID, Metadata: map[string]any{"role": string(tenancysvc.RoleOwner), "via": "cli"},
		})
	})
	return res, err
}

func (s *Service) userByUsername(ctx context.Context, username string) (store.User, error) {
	u, err := s.q.GetUserByUsername(ctx, NormalizeUsername(username))
	if db.IsNotFound(err) {
		return store.User{}, apperr.New(apperr.KindNotFound, "not_found", "No user with this username.")
	}
	if err != nil {
		return store.User{}, fmt.Errorf("identity: user: %w", err)
	}
	return u, nil
}

// changer says who changes an account, for the audit log.
type changer struct {
	orgID uuid.UUID // where the entry goes besides the user's own organizations; Nil for none
	actor string
	id    uuid.UUID
	via   string
}

var cliChanger = changer{actor: auditsvc.ActorSystem, via: "cli"}

// adminChange runs fn for the user in a transaction, revokes every session of the user and records
// action in each of the user's organizations (and the acting admin's).
func (s *Service) adminChange(ctx context.Context, u store.User, by changer, action string, fn func(q *store.Queries) error) (int64, error) {
	ms, err := s.tenancy.MembershipsOfUser(ctx, u.ID)
	if err != nil {
		return 0, err //nolint:wrapcheck // already prefixed
	}
	orgs := make([]uuid.UUID, 0, len(ms)+1)
	for _, m := range ms {
		orgs = append(orgs, m.OrgID)
	}
	if by.orgID != uuid.Nil {
		orgs = append(orgs, by.orgID)
	}
	var revoked int64
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if fn != nil {
			if err := fn(q); err != nil {
				return err
			}
		}
		now := s.clock.Now()
		n, err := q.RevokeUserWebSessions(ctx, store.RevokeUserWebSessionsParams{UserID: u.ID, Now: &now})
		if err != nil {
			return fmt.Errorf("identity: revoke sessions: %w", err)
		}
		revoked = n
		rec := s.audit.WithTx(tx)
		for _, org := range orgs {
			if err := rec.Record(ctx, auditsvc.Entry{
				OrgID: org, ActorType: by.actor, ActorID: by.id, Action: action, TargetType: "user", TargetID: u.ID,
				Metadata: map[string]any{"via": by.via, "sessions_revoked": n},
			}); err != nil {
				return err //nolint:wrapcheck // already prefixed
			}
		}
		return nil
	})
	return revoked, err
}

func (s *Service) setPassword(ctx context.Context, u store.User, by changer, password string, mustChange bool) error {
	if err := checkPasswordPolicy(password); err != nil {
		return apperr.Invalid(err.Error())
	}
	hash, err := s.hasher.hash(ctx, password)
	if err != nil {
		return err
	}
	_, err = s.adminChange(ctx, u, by, auditsvc.ActionPasswordReset, func(q *store.Queries) error {
		if err := q.SetPassword(ctx, store.SetPasswordParams{ID: u.ID, PasswordHash: hash, MustChangePassword: mustChange}); err != nil {
			return fmt.Errorf("identity: set password: %w", err)
		}
		return nil
	})
	return err
}

// ResetPassword sets a new password, clears the lock and revokes every session (CLI: the operator
// is the account's owner, so no change is forced).
func (s *Service) ResetPassword(ctx context.Context, username, password string) error {
	u, err := s.userByUsername(ctx, username)
	if err != nil {
		return err
	}
	return s.setPassword(ctx, u, cliChanger, password, false)
}

// ResetTOTP replaces the TOTP secret and recovery codes with a confirmed enrollment and revokes every
// session. e.Account is the username.
func (s *Service) ResetTOTP(ctx context.Context, e *Enrollment) error {
	u, err := s.userByUsername(ctx, e.Account)
	if err != nil {
		return err
	}
	_, err = s.adminChange(ctx, u, cliChanger, auditsvc.ActionTOTPReset, func(q *store.Queries) error {
		if err := q.SetTOTP(ctx, store.SetTOTPParams{
			ID: u.ID, TotpSecretEnc: s.sealer.Seal(e.Secret, u.ID[:]), RecoveryCodesHash: e.recoveryHash,
		}); err != nil {
			return fmt.Errorf("identity: set TOTP: %w", err)
		}
		return nil
	})
	return err
}

// UserExists reports whether username belongs to a user, for CLI checks before prompting.
func (s *Service) UserExists(ctx context.Context, username string) (bool, error) {
	_, err := s.userByUsername(ctx, username)
	if apperr.IsKind(err, apperr.KindNotFound) {
		return false, nil
	}
	return err == nil, err
}

// OrgOfUser returns the organization of the account with this username (one organization per user).
func (s *Service) OrgOfUser(ctx context.Context, username string) (uuid.UUID, error) {
	u, err := s.userByUsername(ctx, username)
	if err != nil {
		return uuid.Nil, err
	}
	m, err := s.primaryMembership(ctx, u.ID)
	if err != nil {
		return uuid.Nil, err
	}
	if m.OrgID == uuid.Nil {
		return uuid.Nil, apperr.New(apperr.KindNotFound, "not_found", "This user has no organization.")
	}
	return m.OrgID, nil
}

// RevokeAllSessions signs the user out everywhere and returns how many sessions ended.
func (s *Service) RevokeAllSessions(ctx context.Context, username string) (int64, error) {
	u, err := s.userByUsername(ctx, username)
	if err != nil {
		return 0, err
	}
	return s.adminChange(ctx, u, cliChanger, auditsvc.ActionSessionsRevoked, nil)
}

// --- platform administration (web) --------------------------------------------------------------

// OrgDevices revokes every device of an organization, so their agents disconnect before the
// organization is deleted. The device service implements it.
type OrgDevices interface {
	RevokeAllInOrg(ctx context.Context, orgID uuid.UUID) error
}

// SetOrgDevices wires the device service; the services are built in dependency order.
func (s *Service) SetOrgDevices(d OrgDevices) { s.orgDevices = d }

// AdminUser is an account as the platform administrator sees it.
type AdminUser struct {
	ID                 uuid.UUID
	Username           string
	Email              *string
	CreatedAt          time.Time
	LastLoginAt        *time.Time
	Disabled           bool
	Locked             bool
	TOTPEnabled        bool
	MustChangePassword bool
	PlatformAdmin      bool
	OrgID              uuid.UUID
}

func adminChanger(p authz.Principal) changer {
	return changer{orgID: p.OrgID, actor: auditsvc.ActorUser, id: p.UserID, via: "admin"}
}

// requireAdmin repeats the middleware's check, so that no other caller can reach these methods.
func requireAdmin(p authz.Principal) error {
	if !p.MFAPassed || !p.PlatformAdmin || p.MustChangePassword {
		return errNotAdmin
	}
	return nil
}

// target loads a regular account for an admin operation.
func (s *Service) target(ctx context.Context, id uuid.UUID) (store.User, error) {
	u, err := s.q.GetUserByID(ctx, id)
	if db.IsNotFound(err) {
		return store.User{}, apperr.ErrNotFound
	}
	if err != nil {
		return store.User{}, fmt.Errorf("identity: user: %w", err)
	}
	if u.IsPlatformAdmin {
		return store.User{}, errProtected
	}
	return u, nil
}

// ListUsers returns every account, oldest first.
func (s *Service) ListUsers(ctx context.Context, p authz.Principal) ([]AdminUser, error) {
	if err := requireAdmin(p); err != nil {
		return nil, err
	}
	rows, err := s.q.ListUsersWithOrg(ctx)
	if err != nil {
		return nil, fmt.Errorf("identity: list users: %w", err)
	}
	now := s.clock.Now()
	out := make([]AdminUser, 0, len(rows))
	for _, r := range rows {
		out = append(out, AdminUser{
			ID: r.ID, Username: r.Username, Email: r.Email, CreatedAt: r.CreatedAt, LastLoginAt: r.LastLoginAt,
			Disabled: r.DisabledAt != nil, Locked: r.LockedUntil != nil && r.LockedUntil.After(now),
			TOTPEnabled: r.TotpEnabled, MustChangePassword: r.MustChangePassword, PlatformAdmin: r.IsPlatformAdmin,
			OrgID: r.OrgID,
		})
	}
	return out, nil
}

func (s *Service) adminUser(ctx context.Context, id uuid.UUID) (AdminUser, error) {
	u, err := s.q.GetUserByID(ctx, id)
	if err != nil {
		return AdminUser{}, fmt.Errorf("identity: user: %w", err)
	}
	m, err := s.primaryMembership(ctx, id)
	if err != nil {
		return AdminUser{}, err
	}
	return AdminUser{
		ID: u.ID, Username: u.Username, Email: u.Email, CreatedAt: u.CreatedAt, LastLoginAt: u.LastLoginAt,
		Disabled: u.DisabledAt != nil, Locked: u.LockedUntil != nil && u.LockedUntil.After(s.clock.Now()),
		TOTPEnabled: u.TotpEnabled, MustChangePassword: u.MustChangePassword, PlatformAdmin: u.IsPlatformAdmin,
		OrgID: m.OrgID,
	}, nil
}

// CreateUser creates an account with an organization of its own, named after the username. The
// user must change the password at the first sign-in, then set up TOTP.
func (s *Service) CreateUser(ctx context.Context, p authz.Principal, username string, email *string, password string, meta RequestMeta) (AdminUser, error) {
	if err := requireAdmin(p); err != nil {
		return AdminUser{}, err
	}
	username, err := checkUsername(username)
	if err != nil {
		return AdminUser{}, err
	}
	email, err = checkEmail(email)
	if err != nil {
		return AdminUser{}, err
	}
	if err := checkPasswordPolicy(password); err != nil {
		return AdminUser{}, apperr.Invalid(err.Error())
	}
	hash, err := s.hasher.hash(ctx, password)
	if err != nil {
		return AdminUser{}, err
	}
	var userID uuid.UUID
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		orgID, id, err := s.createAccount(ctx, tx, newAccount{
			orgName: username, username: username, email: email, passwordHash: hash, mustChange: true,
		})
		if err != nil {
			return err
		}
		userID = id
		rec := s.audit.WithTx(tx)
		for _, org := range []uuid.UUID{orgID, p.OrgID} {
			if err := rec.Record(ctx, auditsvc.Entry{
				OrgID: org, ActorType: auditsvc.ActorUser, ActorID: p.UserID, Action: auditsvc.ActionUserCreated,
				TargetType: "user", TargetID: id, IP: meta.IP, Metadata: map[string]any{"via": "admin"},
			}); err != nil {
				return err //nolint:wrapcheck // already prefixed
			}
		}
		return nil
	})
	if err != nil {
		return AdminUser{}, err
	}
	return s.adminUser(ctx, userID)
}

// AdminSetPassword sets a temporary password that the user must change at the next sign-in.
func (s *Service) AdminSetPassword(ctx context.Context, p authz.Principal, id uuid.UUID, password string) error {
	if err := requireAdmin(p); err != nil {
		return err
	}
	u, err := s.target(ctx, id)
	if err != nil {
		return err
	}
	return s.setPassword(ctx, u, adminChanger(p), password, true)
}

// AdminResetTOTP turns TOTP off; the user sets it up again at the next sign-in.
func (s *Service) AdminResetTOTP(ctx context.Context, p authz.Principal, id uuid.UUID) error {
	if err := requireAdmin(p); err != nil {
		return err
	}
	u, err := s.target(ctx, id)
	if err != nil {
		return err
	}
	_, err = s.adminChange(ctx, u, adminChanger(p), auditsvc.ActionTOTPReset, func(q *store.Queries) error {
		if err := q.ClearTOTP(ctx, u.ID); err != nil {
			return fmt.Errorf("identity: clear TOTP: %w", err)
		}
		return nil
	})
	return err
}

// SetDisabled locks or unlocks an account. Locking signs the user out everywhere; unlocking also
// clears a lock from failed sign-ins.
func (s *Service) SetDisabled(ctx context.Context, p authz.Principal, id uuid.UUID, disabled bool) error {
	if err := requireAdmin(p); err != nil {
		return err
	}
	u, err := s.target(ctx, id)
	if err != nil {
		return err
	}
	action := auditsvc.ActionUserEnabled
	if disabled {
		action = auditsvc.ActionUserDisabled
	}
	_, err = s.adminChange(ctx, u, adminChanger(p), action, func(q *store.Queries) error {
		var at *time.Time
		if disabled {
			now := s.clock.Now()
			at = &now
		} else if err := q.RecordLoginSuccess(ctx, store.RecordLoginSuccessParams{ID: u.ID, Now: u.LastLoginAt}); err != nil {
			return fmt.Errorf("identity: clear lock: %w", err)
		}
		if _, err := q.SetUserDisabled(ctx, store.SetUserDisabledParams{ID: u.ID, DisabledAt: at}); err != nil {
			return fmt.Errorf("identity: set disabled: %w", err)
		}
		return nil
	})
	return err
}

// DeleteUser disconnects the account's Macs, then deletes the account and the organization it owns
// with its devices, tokens and sessions. The entry in the admin's audit log stays.
func (s *Service) DeleteUser(ctx context.Context, p authz.Principal, id uuid.UUID, meta RequestMeta) error {
	if err := requireAdmin(p); err != nil {
		return err
	}
	u, err := s.target(ctx, id)
	if err != nil {
		return err
	}
	ms, err := s.tenancy.MembershipsOfUser(ctx, u.ID)
	if err != nil {
		return err //nolint:wrapcheck // already prefixed
	}
	// Revoke first, in its own transactions: the agents are told before their rows disappear.
	if s.orgDevices != nil {
		for _, m := range ms {
			if err := s.orgDevices.RevokeAllInOrg(ctx, m.OrgID); err != nil {
				return fmt.Errorf("identity: revoke devices: %w", err)
			}
		}
	}
	return db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		ten := s.tenancy.WithTx(tx)
		for _, m := range ms {
			if m.Role != tenancysvc.RoleOwner || m.OrgID == p.OrgID {
				continue
			}
			if err := ten.DeleteOrg(ctx, m.OrgID); err != nil && !errors.Is(err, apperr.ErrNotFound) {
				return err //nolint:wrapcheck // already prefixed
			}
		}
		n, err := s.q.WithTx(tx).DeleteUser(ctx, u.ID)
		if err != nil {
			return fmt.Errorf("identity: delete user: %w", err)
		}
		if n == 0 {
			return apperr.ErrNotFound
		}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: p.UserID, Action: auditsvc.ActionUserDeleted,
			TargetType: "user", TargetID: u.ID, IP: meta.IP,
			Metadata: map[string]any{"via": "admin", "username": u.Username},
		})
	})
}
