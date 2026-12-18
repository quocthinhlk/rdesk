// Package metrics owns the Prometheus registry. It is served only on RDESK_METRICS_ADDR, which is
// not published to the Internet.
package metrics

import (
	"net/http"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"
	"github.com/prometheus/client_golang/prometheus/promhttp"
)

// Registry holds every server metric.
type Registry struct {
	*prometheus.Registry

	HTTPRequests *prometheus.CounterVec
	HTTPDuration *prometheus.HistogramVec

	// Gateway metrics (P08). Connections and sessions are gauges of this process.
	AgentsConnected  prometheus.Gauge
	ViewersConnected prometheus.Gauge
	SessionsActive   prometheus.Gauge
	// SessionsEnded counts finished sessions by end reason and connection type.
	SessionsEnded *prometheus.CounterVec
	// WSRejected counts WebSocket connections closed before or during authentication, by close code.
	WSClosed *prometheus.CounterVec
}

// New registers the process, Go runtime and HTTP metrics.
func New() *Registry {
	r := &Registry{
		Registry: prometheus.NewRegistry(),
		HTTPRequests: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "rdesk_http_requests_total",
			Help: "HTTP requests by route pattern, method and status.",
		}, []string{"route", "method", "status"}),
		HTTPDuration: prometheus.NewHistogramVec(prometheus.HistogramOpts{
			Name:    "rdesk_http_request_duration_seconds",
			Help:    "HTTP request duration by route pattern and method.",
			Buckets: prometheus.DefBuckets,
		}, []string{"route", "method"}),
	}
	r.AgentsConnected = prometheus.NewGauge(prometheus.GaugeOpts{
		Name: "rdesk_agents_connected", Help: "Agents with an authenticated WebSocket to this process.",
	})
	r.ViewersConnected = prometheus.NewGauge(prometheus.GaugeOpts{
		Name: "rdesk_viewers_connected", Help: "Authenticated viewer WebSockets on this process.",
	})
	r.SessionsActive = prometheus.NewGauge(prometheus.GaugeOpts{
		Name: "rdesk_sessions_active", Help: "Remote sessions that are not ended.",
	})
	r.SessionsEnded = prometheus.NewCounterVec(prometheus.CounterOpts{
		Name: "rdesk_sessions_ended_total", Help: "Ended sessions by reason and connection type.",
	}, []string{"reason", "connection_type"})
	r.WSClosed = prometheus.NewCounterVec(prometheus.CounterOpts{
		Name: "rdesk_ws_closed_total", Help: "WebSocket connections closed by the server, by endpoint and close code.",
	}, []string{"endpoint", "code"})
	r.MustRegister(
		r.AgentsConnected, r.ViewersConnected, r.SessionsActive, r.SessionsEnded, r.WSClosed,
		collectors.NewGoCollector(),
		collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}),
		r.HTTPRequests, r.HTTPDuration,
	)
	return r
}

// Handler serves the registry in the Prometheus text format.
func (r *Registry) Handler() http.Handler {
	return promhttp.HandlerFor(r.Registry, promhttp.HandlerOpts{Registry: r.Registry})
}
