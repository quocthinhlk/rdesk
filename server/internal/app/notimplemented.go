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
