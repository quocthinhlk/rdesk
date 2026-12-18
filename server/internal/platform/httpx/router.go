package httpx

import (
	"log/slog"
	"net/http"
	"net/netip"

	"github.com/go-chi/chi/v5"

	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
)

// RouterOptions configures NewRouter.
type RouterOptions struct {
	Logger         *slog.Logger
	Metrics        *metrics.Registry
	TrustedProxies []netip.Prefix
	HSTS           bool
}

// NewRouter returns a chi router with the middleware every route shares. Unknown routes and
// methods answer with problems.
func NewRouter(o RouterOptions) *chi.Mux {
	r := chi.NewRouter()
	r.Use(
		RequestID(o.Logger),
		RealIP(o.TrustedProxies),
		UserAgent,
		AccessLog(o.Metrics),
		Recoverer,
		SecurityHeaders(o.HSTS),
	)
	r.NotFound(func(w http.ResponseWriter, _ *http.Request) {
		WriteProblem(w, http.StatusNotFound, "not_found", "", nil)
	})
	r.MethodNotAllowed(func(w http.ResponseWriter, _ *http.Request) {
		WriteProblem(w, http.StatusMethodNotAllowed, "invalid_request", "Method not allowed.", nil)
	})
	return r
}
