package app

import (
	"context"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
)

// NotImplemented answers every operation with 501 not_implemented. Module handlers embedded in
// handlers shadow the operations they implement.
type NotImplemented struct{}

var _ api.StrictServerInterface = NotImplemented{}

// GetHealth is not implemented yet.
func (NotImplemented) GetHealth(context.Context, api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// GetReadiness is not implemented yet.
func (NotImplemented) GetReadiness(context.Context, api.GetReadinessRequestObject) (api.GetReadinessResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// EnrollDevice is not implemented yet.
func (NotImplemented) EnrollDevice(context.Context, api.EnrollDeviceRequestObject) (api.EnrollDeviceResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// PreviewEnrollment is not implemented yet.
func (NotImplemented) PreviewEnrollment(context.Context, api.PreviewEnrollmentRequestObject) (api.PreviewEnrollmentResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// Login is not implemented yet.
func (NotImplemented) Login(context.Context, api.LoginRequestObject) (api.LoginResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// Logout is not implemented yet.
func (NotImplemented) Logout(context.Context, api.LogoutRequestObject) (api.LogoutResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// VerifyTotp is not implemented yet.
func (NotImplemented) VerifyTotp(context.Context, api.VerifyTotpRequestObject) (api.VerifyTotpResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// ListDevices is not implemented yet.
func (NotImplemented) ListDevices(context.Context, api.ListDevicesRequestObject) (api.ListDevicesResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// GetDevice is not implemented yet.
func (NotImplemented) GetDevice(context.Context, api.GetDeviceRequestObject) (api.GetDeviceResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// UpdateDevice is not implemented yet.
func (NotImplemented) UpdateDevice(context.Context, api.UpdateDeviceRequestObject) (api.UpdateDeviceResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// CreateSession is not implemented yet.
func (NotImplemented) CreateSession(context.Context, api.CreateSessionRequestObject) (api.CreateSessionResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// TakeoverSession is not implemented yet.
func (NotImplemented) TakeoverSession(context.Context, api.TakeoverSessionRequestObject) (api.TakeoverSessionResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// GetMe is not implemented yet.
func (NotImplemented) GetMe(context.Context, api.GetMeRequestObject) (api.GetMeResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// EndSession is not implemented yet.
func (NotImplemented) EndSession(context.Context, api.EndSessionRequestObject) (api.EndSessionResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// GetSession is not implemented yet.
func (NotImplemented) GetSession(context.Context, api.GetSessionRequestObject) (api.GetSessionResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminListUsers is not implemented yet.
func (NotImplemented) AdminListUsers(context.Context, api.AdminListUsersRequestObject) (api.AdminListUsersResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminCreateUser is not implemented yet.
func (NotImplemented) AdminCreateUser(context.Context, api.AdminCreateUserRequestObject) (api.AdminCreateUserResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminDeleteUser is not implemented yet.
func (NotImplemented) AdminDeleteUser(context.Context, api.AdminDeleteUserRequestObject) (api.AdminDeleteUserResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminDisableUser is not implemented yet.
func (NotImplemented) AdminDisableUser(context.Context, api.AdminDisableUserRequestObject) (api.AdminDisableUserResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminEnableUser is not implemented yet.
func (NotImplemented) AdminEnableUser(context.Context, api.AdminEnableUserRequestObject) (api.AdminEnableUserResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminResetPassword is not implemented yet.
func (NotImplemented) AdminResetPassword(context.Context, api.AdminResetPasswordRequestObject) (api.AdminResetPasswordResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// AdminResetTotp is not implemented yet.
func (NotImplemented) AdminResetTotp(context.Context, api.AdminResetTotpRequestObject) (api.AdminResetTotpResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// RecoverPassword is not implemented yet.
func (NotImplemented) RecoverPassword(context.Context, api.RecoverPasswordRequestObject) (api.RecoverPasswordResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// BeginTotpSetup is not implemented yet.
func (NotImplemented) BeginTotpSetup(context.Context, api.BeginTotpSetupRequestObject) (api.BeginTotpSetupResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// ConfirmTotpSetup is not implemented yet.
func (NotImplemented) ConfirmTotpSetup(context.Context, api.ConfirmTotpSetupRequestObject) (api.ConfirmTotpSetupResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// ChangePassword is not implemented yet.
func (NotImplemented) ChangePassword(context.Context, api.ChangePasswordRequestObject) (api.ChangePasswordResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// ListTokens is not implemented yet.
func (NotImplemented) ListTokens(context.Context, api.ListTokensRequestObject) (api.ListTokensResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// CreateToken is not implemented yet.
func (NotImplemented) CreateToken(context.Context, api.CreateTokenRequestObject) (api.CreateTokenResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// RevokeToken is not implemented yet.
func (NotImplemented) RevokeToken(context.Context, api.RevokeTokenRequestObject) (api.RevokeTokenResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}

// ListNews is not implemented yet.
func (NotImplemented) ListNews(context.Context, api.ListNewsRequestObject) (api.ListNewsResponseObject, error) {
	return nil, apperr.ErrNotImplemented
}
