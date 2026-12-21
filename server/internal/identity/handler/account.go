package handler

import (
	"context"
	"time"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
)

// BeginTotpSetup implements POST /v1/auth/totp/setup.
func (h *Handler) BeginTotpSetup(ctx context.Context, _ api.BeginTotpSetupRequestObject) (api.BeginTotpSetupResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	setup, err := h.svc.BeginTOTPSetup(ctx, p, metaFrom(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.BeginTotpSetup200JSONResponse{
		Secret: setup.Secret, OtpauthUri: setup.URI, QrPng: setup.QRPNG,
	}, nil
}

// ConfirmTotpSetup implements POST /v1/auth/totp/setup/confirm.
func (h *Handler) ConfirmTotpSetup(ctx context.Context, req api.ConfirmTotpSetupRequestObject) (api.ConfirmTotpSetupResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	tok, me, codes, err := h.svc.ConfirmTOTPSetup(ctx, p, req.Body.Code, metaFrom(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	cookie := sessionCookie(tok.Token)
	return api.ConfirmTotpSetup200JSONResponse{
		Body:    api.TotpSetupResult{Me: toAPI(me), RecoveryCodes: codes},
		Headers: api.ConfirmTotpSetup200ResponseHeaders{SetCookie: &cookie},
	}, nil
}

// RecoverPassword implements POST /v1/auth/recover.
func (h *Handler) RecoverPassword(ctx context.Context, req api.RecoverPasswordRequestObject) (api.RecoverPasswordResponseObject, error) {
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	if err := h.svc.RecoverPassword(ctx, req.Body.Username, req.Body.RecoveryCode, req.Body.NewPassword, metaFrom(ctx)); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.RecoverPassword204Response{}, nil
}

// ChangePassword implements POST /v1/me/password.
func (h *Handler) ChangePassword(ctx context.Context, req api.ChangePasswordRequestObject) (api.ChangePasswordResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	if err := h.svc.ChangePassword(ctx, p, req.Body.CurrentPassword, req.Body.NewPassword, metaFrom(ctx)); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.ChangePassword204Response{}, nil
}

// AdminListUsers implements GET /v1/admin/users.
func (h *Handler) AdminListUsers(ctx context.Context, _ api.AdminListUsersRequestObject) (api.AdminListUsersResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	users, err := h.svc.ListUsers(ctx, p)
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	out := make(api.AdminListUsers200JSONResponse, 0, len(users))
	for _, u := range users {
		out = append(out, toAdminUser(u))
	}
	return out, nil
}

// AdminCreateUser implements POST /v1/admin/users.
func (h *Handler) AdminCreateUser(ctx context.Context, req api.AdminCreateUserRequestObject) (api.AdminCreateUserResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	var email *string
	if req.Body.Email != nil {
		e := string(*req.Body.Email)
		email = &e
	}
	u, err := h.svc.CreateUser(ctx, p, req.Body.Username, email, req.Body.Password, metaFrom(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminCreateUser201JSONResponse(toAdminUser(u)), nil
}

// AdminDeleteUser implements DELETE /v1/admin/users/{id}.
func (h *Handler) AdminDeleteUser(ctx context.Context, req api.AdminDeleteUserRequestObject) (api.AdminDeleteUserResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.DeleteUser(ctx, p, req.Id, metaFrom(ctx)); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminDeleteUser204Response{}, nil
}

// AdminResetPassword implements POST /v1/admin/users/{id}/password.
func (h *Handler) AdminResetPassword(ctx context.Context, req api.AdminResetPasswordRequestObject) (api.AdminResetPasswordResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	if err := h.svc.AdminSetPassword(ctx, p, req.Id, req.Body.Password); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminResetPassword204Response{}, nil
}

// AdminResetTotp implements POST /v1/admin/users/{id}/totp/reset.
func (h *Handler) AdminResetTotp(ctx context.Context, req api.AdminResetTotpRequestObject) (api.AdminResetTotpResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.AdminResetTOTP(ctx, p, req.Id); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminResetTotp204Response{}, nil
}

// AdminDisableUser implements POST /v1/admin/users/{id}/disable.
func (h *Handler) AdminDisableUser(ctx context.Context, req api.AdminDisableUserRequestObject) (api.AdminDisableUserResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.SetDisabled(ctx, p, req.Id, true); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminDisableUser204Response{}, nil
}

// AdminEnableUser implements POST /v1/admin/users/{id}/enable.
func (h *Handler) AdminEnableUser(ctx context.Context, req api.AdminEnableUserRequestObject) (api.AdminEnableUserResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.SetDisabled(ctx, p, req.Id, false); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.AdminEnableUser204Response{}, nil
}

func toAdminUser(u service.AdminUser) api.AdminUser {
	return api.AdminUser{
		Id: u.ID, Username: u.Username, Email: u.Email, CreatedAt: u.CreatedAt.UTC(), LastLoginAt: utcPtr(u.LastLoginAt),
		Disabled: u.Disabled, Locked: u.Locked, TotpEnabled: u.TOTPEnabled, MustChangePassword: u.MustChangePassword,
		IsPlatformAdmin: u.PlatformAdmin,
	}
}

func utcPtr(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	return &u
}
