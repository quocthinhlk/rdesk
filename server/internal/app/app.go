// Package app assembles the HTTP server from the modules. It is the only package that knows every
// module; modules do not import each other's handlers.
package app

import (
	"fmt"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
)

// Role selects the route groups a process serves (ADR-0003).
type Role string

// Roles.
const (
	RoleAll     Role = "all"
	RoleAPI     Role = "api"
	RoleGateway Role = "gateway"
)

// ParseRole validates the --role flag.
func ParseRole(s string) (Role, error) {
	switch r := Role(s); r {
	case RoleAll, RoleAPI, RoleGateway:
		return r, nil
	default:
		return "", fmt.Errorf("role %q: want all, api or gateway", s)
	}
}

// maxBodyBytes bounds REST request bodies; the largest is a device enrollment.
const maxBodyBytes = 64 << 10

// Options are the dependencies of the HTTP server.
type Options struct {
	Config  *config.Config
	Logger  *slog.Logger
	Metrics *metrics.Registry
	DB      Pinger
	Role    Role
}

// handlers is the strict server. Module handlers are embedded at depth 1; the fallback's methods
// sit at depth 2, so a module method always wins and every other operation answers 501.
type handlers struct {
	*healthHandler
	fallback
}

type fallback struct{ NotImplemented }

var _ api.StrictServerInterface = handlers{}

// NewHandler returns the public HTTP handler for the role.
func NewHandler(o Options) http.Handler {
	r := httpx.NewRouter(httpx.RouterOptions{
		Logger:         o.Logger,
		Metrics:        o.Metrics,
		TrustedProxies: o.Config.TrustedPrefixes,
		HSTS:           !o.Config.IsDev(),
	})

	strict := api.NewStrictHandlerWithOptions(handlers{healthHandler: &healthHandler{db: o.DB}}, nil,
		api.StrictHTTPServerOptions{
			RequestErrorHandlerFunc:  httpx.WriteRequestError,
			ResponseErrorHandlerFunc: httpx.WriteError,
		})
	wrapper := &api.ServerInterfaceWrapper{Handler: strict, ErrorHandlerFunc: httpx.WriteRequestError}

	// Health answers on every role.
	r.Get("/healthz", wrapper.GetHealth)
	r.Get("/readyz", wrapper.GetReadiness)

	if o.Role == RoleAll || o.Role == RoleAPI {
		r.Group(func(r chi.Router) {
			r.Use(httpx.Timeout(o.Config.RequestTimeout), httpx.MaxBodyBytes(maxBodyBytes))
			api.HandlerWithOptions(strict, api.ChiServerOptions{
				BaseRouter:       r,
				ErrorHandlerFunc: httpx.WriteRequestError,
			})
		})
	}
	if o.Role == RoleAll || o.Role == RoleGateway {
		// WebSocket routes have no request timeout: the connection lives as long as the session.
		r.Group(func(r chi.Router) {
			r.Get("/v1/agent/ws", notImplementedWS)
			r.Get("/v1/viewer/ws", notImplementedWS)
		})
	}
	return r
}

// notImplementedWS stands in for the gateway until P08.
func notImplementedWS(w http.ResponseWriter, _ *http.Request) {
	httpx.WriteProblem(w, http.StatusNotImplemented, "not_implemented", "This endpoint is not implemented yet.", nil)
}
