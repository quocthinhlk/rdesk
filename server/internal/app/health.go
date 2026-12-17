package app

import (
	"context"
	"time"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
)

// Pinger is the part of the database pool readiness needs.
type Pinger interface {
	Ping(ctx context.Context) error
}

type healthHandler struct {
	db Pinger
}

// GetHealth answers while the process runs; it checks nothing else.
func (h *healthHandler) GetHealth(context.Context, api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return api.GetHealth200JSONResponse{Status: api.Ok}, nil
}

// GetReadiness answers 200 when the database responds within two seconds.
func (h *healthHandler) GetReadiness(ctx context.Context, _ api.GetReadinessRequestObject) (api.GetReadinessResponseObject, error) {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	if err := h.db.Ping(ctx); err != nil {
		log.FromContext(ctx).WarnContext(ctx, "readiness: database unavailable", "error", err)
		return api.GetReadiness503JSONResponse{Status: api.Unavailable}, nil
	}
	return api.GetReadiness200JSONResponse{Status: api.Ok}, nil
}
