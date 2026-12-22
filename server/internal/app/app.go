// Package app assembles the HTTP server from the modules. It is the only package that knows every
// module; modules do not import each other's handlers.
package app

import (
	"fmt"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	deviceshandler "github.com/quocthinhlk/rdesk/server/internal/devices/handler"
	"github.com/quocthinhlk/rdesk/server/internal/gateway"
	identityhandler "github.com/quocthinhlk/rdesk/server/internal/identity/handler"
	newshandler "github.com/quocthinhlk/rdesk/server/internal/news/handler"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	remotehandler "github.com/quocthinhlk/rdesk/server/internal/remote/handler"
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
	// Identity serves the auth operations; Auth resolves session cookies (the identity service).
	Identity *identityhandler.Handler
	Auth     identityhandler.Authenticator
	// Devices serves enrollment and device management.
	Devices *deviceshandler.Handler
	// Sessions serves the session operations; Gateway the two WebSocket endpoints. A nil Gateway
	// leaves the WebSocket routes answering 501.
	Sessions *remotehandler.Handler
	Gateway  *gateway.Gateway
	// News serves the public headlines; nil leaves GET /v1/news answering 501.
	News *newshandler.Handler
}

// handlers is the strict server. Module handlers are embedded at depth 1; the fallback's methods
// sit at depth 2, so a module method always wins and every other operation answers 501.
type handlers struct {
	*healthHandler
	*identityHandler
	*devicesHandler
	*sessionsHandler
	*newsHandler
	fallback
}

// Aliases give the embedded handlers distinct field names; both types are called Handler.
type (
	identityHandler = identityhandler.Handler
	devicesHandler  = deviceshandler.Handler
	sessionsHandler = remotehandler.Handler
	newsHandler     = newshandler.Handler
)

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

	h := handlers{healthHandler: &healthHandler{db: o.DB}, identityHandler: o.Identity, devicesHandler: o.Devices, sessionsHandler: o.Sessions, newsHandler: o.News}
	strict := api.NewStrictHandlerWithOptions(h, []api.StrictMiddlewareFunc{identityhandler.RequireSession(o.Auth)},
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
			r.Use(
				httpx.RequireSameOrigin(o.Config.PublicOrigin),
				httpx.Timeout(o.Config.RequestTimeout),
				httpx.MaxBodyBytes(maxBodyBytes),
			)
			api.HandlerWithOptions(strict, api.ChiServerOptions{
				BaseRouter:       r,
				ErrorHandlerFunc: httpx.WriteRequestError,
			})
		})
	}
	if o.Role == RoleAll || o.Role == RoleGateway {
		// WebSocket routes have no request timeout: the connection lives as long as the session.
		r.Group(func(r chi.Router) {
			if o.Gateway == nil {
				r.Get("/v1/agent/ws", notImplementedWS)
				r.Get("/v1/viewer/ws", notImplementedWS)
				return
			}
			agent, viewer := o.Gateway.Handlers()
			r.Method(http.MethodGet, "/v1/agent/ws", agent)
			r.Method(http.MethodGet, "/v1/viewer/ws", viewer)
		})
	}
	return r
}

// notImplementedWS stands in for the gateway when there is none (tests).
func notImplementedWS(w http.ResponseWriter, _ *http.Request) {
	httpx.WriteProblem(w, http.StatusNotImplemented, "not_implemented", "This endpoint is not implemented yet.", nil)
}
