package service

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"rsc.io/qr"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	"github.com/quocthinhlk/rdesk/server/internal/identity/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

// Errors of the self-service account operations.
var (
	ErrTOTPSetupRequired = apperr.New(apperr.KindConflict, "totp_setup_required",
		"TOTP is not set up for this account yet.")
	ErrTOTPAlreadyEnabled = apperr.New(apperr.KindConflict, "totp_already_enabled",
		"TOTP is already set up for this account.")
	ErrTOTPSetupMissing = apperr.New(apperr.KindConflict, "totp_setup_missing",
		"Start the TOTP setup first.")
	ErrInvalidRecovery = apperr.New(apperr.KindUnauthenticated, "invalid_recovery",
		"Invalid username or recovery code.")
	ErrWrongPassword = apperr.New(apperr.KindInvalid, "wrong_password", "The current password is wrong.")
	// ErrPasswordChangeRequired answers every other operation while must_change_password is set.
	ErrPasswordChangeRequired = apperr.New(apperr.KindForbidden, "password_change_required",
		"Change your password first.")
)

// TOTPSetup is a new secret for the authenticator app. It is shown once.
type TOTPSetup struct {
	Secret string
	URI    string
	QRPNG  []byte
}

// pendingAAD binds a pending secret to its user and purpose, so it cannot be swapped with the
// confirmed secret column.
func pendingAAD(userID uuid.UUID) []byte { return append(userID[:], "totp-pending"...) }

// BeginTOTPSetup stores a new pending secret for the pre-MFA session p and returns it. The account
// must not have TOTP yet. Calling it again replaces the pending secret.
func (s *Service) BeginTOTPSetup(ctx context.Context, p authz.Principal, meta RequestMeta) (TOTPSetup, error) {
	if p.MFAPassed {
		return TOTPSetup{}, ErrTOTPAlreadyEnabled
	}
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return TOTPSetup{}, fmt.Errorf("identity: TOTP setup: %w", err)
	}
	if err := s.limit(meta, u.Username); err != nil {
		return TOTPSetup{}, err
	}
	if u.TotpEnabled {
		return TOTPSetup{}, ErrTOTPAlreadyEnabled
	}
	enr, err := NewEnrollment(u.Username, nil)
	if err != nil {
		return TOTPSetup{}, err
	}
	if err := s.q.SetPendingTOTP(ctx, store.SetPendingTOTPParams{
		ID: u.ID, TotpPendingEnc: s.sealer.Seal(enr.Secret, pendingAAD(u.ID)),
	}); err != nil {
		return TOTPSetup{}, fmt.Errorf("identity: store pending TOTP: %w", err)
	}
	uri := enr.URI(s.cfg.Issuer)
	code, err := qr.Encode(uri, qr.M)
	if err != nil {
		return TOTPSetup{}, fmt.Errorf("identity: QR code: %w", err)
	}
	code.Scale = 6
	return TOTPSetup{Secret: enr.SecretBase32(), URI: uri, QRPNG: code.PNG()}, nil
}

// ConfirmTOTPSetup checks a code against the pending secret. On success TOTP is on, new recovery
// codes replace any old ones, and p is replaced by a fully signed-in session: the user has given
// the password and a valid code.
func (s *Service) ConfirmTOTPSetup(ctx context.Context, p authz.Principal, code string, meta RequestMeta) (SessionToken, Me, []string, error) {
	if p.MFAPassed {
		return SessionToken{}, Me{}, nil, ErrTOTPAlreadyEnabled
	}
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return SessionToken{}, Me{}, nil, fmt.Errorf("identity: TOTP confirm: %w", err)
	}
	if err := s.limit(meta, u.Username); err != nil {
		return SessionToken{}, Me{}, nil, err
	}
	switch {
	case u.TotpEnabled:
		return SessionToken{}, Me{}, nil, ErrTOTPAlreadyEnabled
	case u.TotpPendingEnc == nil:
		return SessionToken{}, Me{}, nil, ErrTOTPSetupMissing
	}
	now := s.clock.Now()
	fail := func(reason string) (SessionToken, Me, []string, error) {
		s.record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionTOTPFailure,
			IP: meta.IP, Metadata: map[string]any{"reason": reason, "purpose": "setup"},
		})
		return SessionToken{}, Me{}, nil, ErrTOTPInvalid
	}
	if u.LockedUntil != nil && u.LockedUntil.After(now) {
		return fail("locked")
	}
	secret, err := s.sealer.Open(u.TotpPendingEnc, pendingAAD(u.ID))
	if err != nil {
		return SessionToken{}, Me{}, nil, fmt.Errorf("identity: pending TOTP secret: %w", err)
	}
	step, ok := matchTOTP(secret, strings.TrimSpace(code), now)
	if !ok {
		s.countFailure(ctx, u.ID, p.OrgID, meta)
		return fail("wrong")
	}

	codes, hashes := newRecoveryCodes()
	var tok SessionToken
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.SetTOTP(ctx, store.SetTOTPParams{
			ID: u.ID, TotpSecretEnc: s.sealer.Seal(secret, u.ID[:]), RecoveryCodesHash: hashes,
		}); err != nil {
			return fmt.Errorf("identity: enable TOTP: %w", err)
		}
		// The code just used cannot be replayed at the next sign-in.
		if _, err := q.AdvanceTOTPStep(ctx, store.AdvanceTOTPStepParams{ID: u.ID, Step: step}); err != nil {
			return fmt.Errorf("identity: TOTP step: %w", err)
		}
		tok, err = s.finishSignIn(ctx, q, p, u.ID, now, meta)
		if err != nil {
			return err
		}
		rec := s.audit.WithTx(tx)
		if err := rec.Record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionTOTPEnabled,
			TargetType: "user", TargetID: u.ID, IP: meta.IP,
		}); err != nil {
			return err //nolint:wrapcheck // already prefixed
		}
		return rec.Record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionLoginSuccess,
			IP: meta.IP, Metadata: map[string]any{"method": "totp_setup"},
		})
	})
	if err != nil {
		return SessionToken{}, Me{}, nil, err
	}
	me, err := s.Me(ctx, authz.Principal{UserID: u.ID, OrgID: p.OrgID})
	return tok, me, codes, err
}

// ChangePassword replaces the caller's password after checking the current one, clears
// must_change_password and signs out every other session of the user.
func (s *Service) ChangePassword(ctx context.Context, p authz.Principal, current, next string, meta RequestMeta) error {
	u, err := s.q.GetUserByID(ctx, p.UserID)
	if err != nil {
		return fmt.Errorf("identity: change password: %w", err)
	}
	if err := s.limit(meta, u.Username); err != nil {
		return err
	}
	ok, err := s.hasher.verify(ctx, current, u.PasswordHash)
	if err != nil {
		return err
	}
	if !ok {
		s.countFailure(ctx, u.ID, p.OrgID, meta)
		return ErrWrongPassword
	}
	if err := checkPasswordPolicy(next); err != nil {
		return apperr.Invalid(err.Error())
	}
	if next == current {
		return apperr.Invalid("The new password must differ from the current one.")
	}
	hash, err := s.hasher.hash(ctx, next)
	if err != nil {
		return err
	}
	return db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.SetPassword(ctx, store.SetPasswordParams{ID: u.ID, PasswordHash: hash, MustChangePassword: false}); err != nil {
			return fmt.Errorf("identity: set password: %w", err)
		}
		now := s.clock.Now()
		n, err := q.RevokeOtherWebSessions(ctx, store.RevokeOtherWebSessionsParams{UserID: u.ID, KeepID: p.SessionID, Now: &now})
		if err != nil {
			return fmt.Errorf("identity: revoke other sessions: %w", err)
		}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: p.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionPasswordChanged,
			TargetType: "user", TargetID: u.ID, IP: meta.IP, Metadata: map[string]any{"sessions_revoked": n},
		})
	})
}

// RecoverPassword is "forgot password": a recovery code, used up, lets the user set a new password.
// Every session of the account ends; the user then signs in with the new password and TOTP. Unknown
// usernames, wrong codes, and disabled or locked accounts all answer ErrInvalidRecovery.
func (s *Service) RecoverPassword(ctx context.Context, username, code, next string, meta RequestMeta) error {
	username = NormalizeUsername(username)
	if err := s.limit(meta, username); err != nil {
		return err
	}
	if err := checkPasswordPolicy(next); err != nil {
		return apperr.Invalid(err.Error())
	}
	fail := func(orgID, userID uuid.UUID, reason string) error {
		actor := auditsvc.ActorAnonymous
		if userID != uuid.Nil {
			actor = auditsvc.ActorUser
		}
		s.record(ctx, auditsvc.Entry{
			OrgID: orgID, ActorType: actor, ActorID: userID, Action: auditsvc.ActionRecoverFailure,
			IP: meta.IP, Metadata: map[string]any{"reason": reason},
		})
		return ErrInvalidRecovery
	}
	// The new password is hashed before the lookup, so an unknown username takes as long.
	hash, err := s.hasher.hash(ctx, next)
	if err != nil {
		return err
	}
	u, err := s.q.GetUserByUsername(ctx, username)
	if db.IsNotFound(err) {
		return fail(uuid.Nil, uuid.Nil, "unknown_user")
	}
	if err != nil {
		return fmt.Errorf("identity: recover: %w", err)
	}
	m, err := s.primaryMembership(ctx, u.ID)
	if err != nil {
		return err
	}
	now := s.clock.Now()
	switch {
	case u.DisabledAt != nil:
		return fail(m.OrgID, u.ID, "disabled")
	case u.LockedUntil != nil && u.LockedUntil.After(now):
		return fail(m.OrgID, u.ID, "locked")
	}
	norm, valid := normalizeRecoveryCode(code)
	if !valid {
		return fail(m.OrgID, u.ID, "malformed")
	}

	errWrong := apperr.New(apperr.KindUnauthenticated, "invalid_recovery", "wrong code") // rolls back
	err = db.InTx(ctx, s.db, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		n, err := q.ConsumeRecoveryCode(ctx, store.ConsumeRecoveryCodeParams{ID: u.ID, CodeHash: hashRecoveryCode(norm)})
		if err != nil {
			return fmt.Errorf("identity: recovery code: %w", err)
		}
		if n == 0 {
			return errWrong
		}
		if err := q.SetPassword(ctx, store.SetPasswordParams{ID: u.ID, PasswordHash: hash, MustChangePassword: false}); err != nil {
			return fmt.Errorf("identity: set password: %w", err)
		}
		revoked, err := q.RevokeUserWebSessions(ctx, store.RevokeUserWebSessionsParams{UserID: u.ID, Now: &now})
		if err != nil {
			return fmt.Errorf("identity: revoke sessions: %w", err)
		}
		return s.audit.WithTx(tx).Record(ctx, auditsvc.Entry{
			OrgID: m.OrgID, ActorType: auditsvc.ActorUser, ActorID: u.ID, Action: auditsvc.ActionPasswordRecover,
			TargetType: "user", TargetID: u.ID, IP: meta.IP, Metadata: map[string]any{"sessions_revoked": revoked},
		})
	})
	if err == errWrong { //nolint:errorlint // sentinel created above, never wrapped
		s.countFailure(ctx, u.ID, m.OrgID, meta)
		return fail(m.OrgID, u.ID, "wrong_code")
	}
	return err
}
