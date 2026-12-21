package handler

import (
	"context"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
)

// ListTokens implements GET /v1/tokens.
func (h *Handler) ListTokens(ctx context.Context, _ api.ListTokensRequestObject) (api.ListTokensResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	ts, err := h.svc.ListAccessTokens(ctx, p.OrgID)
	if err != nil {
		return nil, err //nolint:wrapcheck // already prefixed
	}
	out := make(api.ListTokens200JSONResponse, 0, len(ts))
	for _, t := range ts {
		out = append(out, toAccessToken(t))
	}
	return out, nil
}

// CreateToken implements POST /v1/tokens.
func (h *Handler) CreateToken(ctx context.Context, req api.CreateTokenRequestObject) (api.CreateTokenResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	label := ""
	if req.Body.Label != nil {
		label = *req.Body.Label
	}
	token, t, err := h.svc.CreateAccessToken(ctx, p.OrgID, p.UserID, label, string(req.Body.Duration),
		service.UserActor(p.UserID, httpx.ClientIP(ctx)))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.CreateToken201JSONResponse{Token: token, Info: toAccessToken(t)}, nil
}

// RevokeToken implements DELETE /v1/tokens/{id}.
func (h *Handler) RevokeToken(ctx context.Context, req api.RevokeTokenRequestObject) (api.RevokeTokenResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.RevokeToken(ctx, p.OrgID, req.Id, service.UserActor(p.UserID, httpx.ClientIP(ctx))); err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.RevokeToken204Response{}, nil
}

func toAccessToken(t service.AccessToken) api.AccessToken {
	out := api.AccessToken{
		Id: t.ID, Label: t.Label, CreatedAt: t.CreatedAt.UTC(), ExpiresAt: utc(t.ExpiresAt),
		Status: api.AccessTokenStatus(t.Status),
	}
	if t.DeviceID != nil {
		out.Device = &api.TokenDevice{Id: *t.DeviceID, Name: t.DeviceName}
	}
	return out
}
