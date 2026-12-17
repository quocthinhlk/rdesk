package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/identity/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	tenancysvc "github.com/quocthinhlk/rdesk/server/internal/tenancy/service"
)

// BootstrapResult identifies what Bootstrap created.
type BootstrapResult struct {
	OrgID  uuid.UUID
	UserID uuid.UUID
}

// Bootstrap creates an organization and its owner with a confirmed TOTP enrollment, in one
// transaction. The CLI calls it after the user typed a valid code from e.
func (s *Service) Bootstrap(ctx context.Context, orgName, password string, e *Enrollment) (BootstrapResult, error) {
	email := normalizeEmail(e.Email)
	if len(email) < 3 || len(email) > 254 || !containsAt(email) {
		return BootstrapResult{}, apperr.Invalid("Email is not valid.")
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
		org, err := s.tenancy.WithTx(tx).CreateOrg(ctx, orgName)
		if err != nil {
			return err //nolint:wrapcheck // apperr passes through
		}
		userID := ids.New()
		_, err = s.q.WithTx(tx).CreateUser(ctx, store.CreateUserParams{
			ID: userID, Email: email, PasswordHash: hash,
			TotpSecretEnc: s.sealer.Seal(e.Secret, userID[:]), TotpEnabled: true,
			RecoveryCodesHash: e.recoveryHash, CreatedAt: s.clock.Now(),
		})
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return apperr.New(apperr.KindConflict, "user_exists", "A user with this email already exists.")
		}
		if err != nil {
			return fmt.Errorf("identity: create user: %w", err)
		}
		if err := s.tenancy.WithTx(tx).AddMember(ctx, org.ID, userID, tenancysvc.RoleOwner); err != nil {
			return err //nolint:wrapcheck // apperr passes through
		}
		res = BootstrapResult{OrgID: org.ID, UserID: userID}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: org.ID, ActorType: auditsvc.ActorSystem, Action: auditsvc.ActionUserCreated,
			TargetType: "user", TargetID: userID, Metadata: map[string]any{"role": string(tenancysvc.RoleOwner), "via": "cli"},
		})
	})
	return res, err
}

func containsAt(s string) bool {
	for i := 1; i < len(s)-1; i++ {
		if s[i] == '@' {
			return true
		}
	}
	return false
}

func (s *Service) userByEmail(ctx context.Context, email string) (store.User, error) {
	u, err := s.q.GetUserByEmail(ctx, normalizeEmail(email))
	if db.IsNotFound(err) {
		return store.User{}, apperr.New(apperr.KindNotFound, "not_found", "No user with this email.")
	}
	if err != nil {
		return store.User{}, fmt.Errorf("identity: user: %w", err)
	}
	return u, nil
}

// adminChange runs fn for the user in a transaction, revokes every session of the user and records
// action in each of the user's organizations.
func (s *Service) adminChange(ctx context.Context, email, action string, fn func(q *store.Queries, u store.User) error) (int64, error) {
	u, err := s.userByEmail(ctx, email)
	if err != nil {
		return 0, err
	}
	ms, err := s.tenancy.MembershipsOfUser(ctx, u.ID)
	if err != nil {
		return 0, err //nolint:wrapcheck // already prefixed
	}
	var revoked int64
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if fn != nil {
			if err := fn(q, u); err != nil {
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
		for _, m := range ms {
			if err := rec.Record(ctx, auditsvc.Entry{
				OrgID: m.OrgID, ActorType: auditsvc.ActorSystem, Action: action, TargetType: "user", TargetID: u.ID,
				Metadata: map[string]any{"via": "cli", "sessions_revoked": n},
			}); err != nil {
				return err //nolint:wrapcheck // already prefixed
			}
		}
		return nil
	})
	return revoked, err
}

// ResetPassword sets a new password, clears the lock and revokes every session.
func (s *Service) ResetPassword(ctx context.Context, email, password string) error {
	if err := checkPasswordPolicy(password); err != nil {
		return apperr.Invalid(err.Error())
	}
	hash, err := s.hasher.hash(ctx, password)
	if err != nil {
		return err
	}
	_, err = s.adminChange(ctx, email, auditsvc.ActionPasswordReset, func(q *store.Queries, u store.User) error {
		if err := q.SetPassword(ctx, store.SetPasswordParams{ID: u.ID, PasswordHash: hash}); err != nil {
			return fmt.Errorf("identity: set password: %w", err)
		}
		return nil
	})
	return err
}

// ResetTOTP replaces the TOTP secret and recovery codes with a confirmed enrollment and revokes every
// session.
func (s *Service) ResetTOTP(ctx context.Context, e *Enrollment) error {
	_, err := s.adminChange(ctx, e.Email, auditsvc.ActionTOTPReset, func(q *store.Queries, u store.User) error {
		if err := q.SetTOTP(ctx, store.SetTOTPParams{
			ID: u.ID, TotpSecretEnc: s.sealer.Seal(e.Secret, u.ID[:]), RecoveryCodesHash: e.recoveryHash,
		}); err != nil {
			return fmt.Errorf("identity: set TOTP: %w", err)
		}
		return nil
	})
	return err
}

// UserExists reports whether email belongs to a user, for CLI checks before prompting.
func (s *Service) UserExists(ctx context.Context, email string) (bool, error) {
	_, err := s.userByEmail(ctx, email)
	if apperr.IsKind(err, apperr.KindNotFound) {
		return false, nil
	}
	return err == nil, err
}

// RevokeAllSessions signs the user out everywhere and returns how many sessions ended.
func (s *Service) RevokeAllSessions(ctx context.Context, email string) (int64, error) {
	return s.adminChange(ctx, email, auditsvc.ActionSessionsRevoked, nil)
}
