// Package handler exposes the device service over REST: enrollment (public, rate limited by IP)
// and device management (signed-in users of the organization).
package handler

import (
	"context"
	"time"

	"github.com/google/uuid"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
)

// PresenceInfo is the presence of a device as the API reports it.
type PresenceInfo struct {
	State    string // unknown, online, sleep or offline
	Since    time.Time
	LastSeen *time.Time
}

// ActiveInfo describes the session that holds a device.
type ActiveInfo struct {
	ID        uuid.UUID
	StartedAt time.Time
	UserAgent string
}

// Enricher supplies what only the gateway and the session service know. Without one every device
// reports presence "unknown" and no session.
type Enricher interface {
	Presence(ctx context.Context, d service.Device) PresenceInfo
	ActiveSession(ctx context.Context, d service.Device) *ActiveInfo
}

// Handler implements the device operations of the strict server.
type Handler struct {
	svc    *service.Service
	enrich Enricher
}

// New returns the handler.
func New(svc *service.Service) *Handler { return &Handler{svc: svc} }

// WithEnricher adds presence and session information to device responses.
func (h *Handler) WithEnricher(e Enricher) *Handler {
	h.enrich = e
	return h
}

func principal(ctx context.Context) (authz.Principal, error) {
	p, ok := authz.FromContext(ctx)
	if !ok {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	return p, nil
}

func meta(ctx context.Context) service.RequestMeta {
	return service.RequestMeta{IP: httpx.ClientIP(ctx)}
}

// PreviewEnrollment implements POST /v1/agent/enroll/preview.
func (h *Handler) PreviewEnrollment(ctx context.Context, req api.PreviewEnrollmentRequestObject) (api.PreviewEnrollmentResponseObject, error) {
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	p, err := h.svc.PreviewEnrollment(ctx, req.Body.Token, meta(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.PreviewEnrollment200JSONResponse{
		OrgName: p.OrgName, AccountMasked: p.AccountMasked, ExpiresAt: utc(p.ExpiresAt),
	}, nil
}

// EnrollDevice implements POST /v1/agent/enroll.
func (h *Handler) EnrollDevice(ctx context.Context, req api.EnrollDeviceRequestObject) (api.EnrollDeviceResponseObject, error) {
	b := req.Body
	if b == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	res, err := h.svc.Enroll(ctx, service.EnrollInput{
		Token: b.Token, PublicKey: b.PublicKey, KeyAlg: string(b.KeyAlg), DeviceName: b.DeviceName,
		Platform: string(b.Platform), OSVersion: b.OsVersion, AgentVersion: b.AgentVersion,
	}, meta(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.EnrollDevice201JSONResponse{DeviceId: res.DeviceID, Status: api.EnrollmentResultStatus(res.Status)}, nil
}

// ListDevices implements GET /v1/devices.
func (h *Handler) ListDevices(ctx context.Context, _ api.ListDevicesRequestObject) (api.ListDevicesResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	ds, err := h.svc.ListDevices(ctx, p.OrgID)
	if err != nil {
		return nil, err //nolint:wrapcheck // already prefixed
	}
	out := make(api.ListDevices200JSONResponse, 0, len(ds))
	for _, d := range ds {
		out = append(out, h.toAPI(ctx, d))
	}
	return out, nil
}

// GetDevice implements GET /v1/devices/{id}.
func (h *Handler) GetDevice(ctx context.Context, req api.GetDeviceRequestObject) (api.GetDeviceResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	d, err := h.svc.GetDevice(ctx, p.OrgID, req.Id)
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.GetDevice200JSONResponse(h.toAPI(ctx, d)), nil
}

// UpdateDevice implements PATCH /v1/devices/{id}.
func (h *Handler) UpdateDevice(ctx context.Context, req api.UpdateDeviceRequestObject) (api.UpdateDeviceResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	d, err := h.svc.Rename(ctx, p.OrgID, req.Id, req.Body.Name, service.UserActor(p.UserID, httpx.ClientIP(ctx)))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.UpdateDevice200JSONResponse(h.toAPI(ctx, d)), nil
}

// utc writes times in UTC whatever the time zone of the database session.
func utc(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	return &u
}

// toAPI maps a device, with the presence and the session the enricher knows about.
func (h *Handler) toAPI(ctx context.Context, d service.Device) api.Device {
	since := d.CreatedAt
	if d.LastSeenAt != nil {
		since = *d.LastSeenAt
	}
	out := api.Device{
		Id: d.ID, Name: d.Name, Platform: api.DevicePlatform(d.Platform), OsVersion: d.OSVersion,
		AgentVersion: d.AgentVersion, Status: api.DeviceStatus(d.Status), AccessExpiresAt: utc(d.AccessExpiresAt),
		Presence: api.Presence{State: api.Unknown, Since: since.UTC(), LastSeenAt: utc(d.LastSeenAt)},
	}
	if h.enrich == nil {
		return out
	}
	p := h.enrich.Presence(ctx, d)
	out.Presence = api.Presence{State: api.PresenceState(p.State), Since: p.Since.UTC(), LastSeenAt: utc(p.LastSeen)}
	if a := h.enrich.ActiveSession(ctx, d); a != nil {
		out.ActiveSession = &api.ActiveSession{Id: a.ID, StartedAt: a.StartedAt.UTC(), UserAgent: a.UserAgent}
	}
	return out
}
