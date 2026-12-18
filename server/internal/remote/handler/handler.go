// Package handler exposes the session service over REST: create, take over, read and end sessions.
package handler

import (
	"context"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
	"github.com/quocthinhlk/rdesk/server/internal/remote/service"
)

// Handler implements the session operations of the strict server.
type Handler struct {
	svc *service.Service
}

// New returns the handler.
func New(svc *service.Service) *Handler { return &Handler{svc: svc} }

func principal(ctx context.Context) (authz.Principal, error) {
	p, ok := authz.FromContext(ctx)
	if !ok {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	return p, nil
}

func meta(ctx context.Context) service.Meta {
	return service.Meta{IP: httpx.ClientIP(ctx), UserAgent: httpx.UserAgentFrom(ctx)}
}

// CreateSession implements POST /v1/devices/{id}/sessions.
func (h *Handler) CreateSession(ctx context.Context, req api.CreateSessionRequestObject) (api.CreateSessionResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	g, err := h.svc.Create(ctx, p, req.Id, meta(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.CreateSession201JSONResponse(toGrant(g)), nil
}

// TakeoverSession implements POST /v1/devices/{id}/sessions/takeover.
func (h *Handler) TakeoverSession(ctx context.Context, req api.TakeoverSessionRequestObject) (api.TakeoverSessionResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	g, err := h.svc.Takeover(ctx, p, req.Id, req.Body.TotpCode, meta(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.TakeoverSession201JSONResponse(toGrant(g)), nil
}

// GetSession implements GET /v1/sessions/{id}.
func (h *Handler) GetSession(ctx context.Context, req api.GetSessionRequestObject) (api.GetSessionResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	s, err := h.svc.Get(ctx, p, req.Id)
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	out := api.Session{Id: s.ID, DeviceId: s.DeviceID, StartedAt: s.StartedAt.UTC(), State: api.SessionState(s.State)}
	if s.State == service.StateRequested {
		out.State = api.SessionStatePending
	}
	if s.ConnectionType != "" {
		ct := api.SessionConnectionType(s.ConnectionType)
		out.ConnectionType = &ct
	}
	return api.GetSession200JSONResponse(out), nil
}

// EndSession implements DELETE /v1/sessions/{id}.
func (h *Handler) EndSession(ctx context.Context, req api.EndSessionRequestObject) (api.EndSessionResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.EndByUser(ctx, p, req.Id, meta(ctx)); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.EndSession204Response{}, nil
}

// ToAPIIce maps ICE servers to the API shape.
func ToAPIIce(in []service.IceServer) []api.IceServer {
	out := make([]api.IceServer, 0, len(in))
	for _, s := range in {
		is := api.IceServer{Urls: s.URLs}
		if s.Username != "" {
			u, c := s.Username, s.Credential
			is.Username, is.Credential = &u, &c
		}
		out = append(out, is)
	}
	return out
}

func toGrant(g service.Grant) api.SessionGrant {
	return api.SessionGrant{SessionId: g.SessionID, IceServers: ToAPIIce(g.ICE), ExpiresAt: g.ExpiresAt.UTC()}
}
