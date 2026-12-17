// Package wsx wraps github.com/coder/websocket with the limits and checks every RDesk socket needs.
package wsx

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"

	"github.com/coder/websocket"
)

// Close codes from docs/PROTOCOL.md.
const (
	CloseBadRequest      websocket.StatusCode = 4400
	CloseUnauthenticated websocket.StatusCode = 4401
	CloseForbidden       websocket.StatusCode = 4403
	CloseReplaced        websocket.StatusCode = 4409
	CloseRateLimited     websocket.StatusCode = 4429
)

// MaxMessageBytes is the largest frame a peer may send (docs/PROTOCOL.md, size limits).
const MaxMessageBytes = 64 << 10

// ErrOrigin means the Origin header did not match the public origin.
var ErrOrigin = errors.New("wsx: origin rejected")

// AcceptOptions configures Accept.
type AcceptOptions struct {
	// PublicOrigin is RDESK_PUBLIC_URL; a request with an Origin header must match it exactly.
	PublicOrigin *url.URL
	// RequireOrigin rejects requests without an Origin header. Set it on browser-only routes; the
	// agent is not a browser and sends none.
	RequireOrigin bool
}

// CheckOrigin applies the CLAUDE.md §7.8 rule to a WebSocket upgrade.
func CheckOrigin(r *http.Request, public *url.URL, require bool) error {
	origin := r.Header.Get("Origin")
	if origin == "" {
		if require {
			return ErrOrigin
		}
		return nil
	}
	u, err := url.Parse(origin)
	if err != nil || u.Scheme != public.Scheme || u.Host != public.Host {
		return ErrOrigin
	}
	return nil
}

// Accept checks the Origin, upgrades the connection and sets the read limit. On failure it has
// already written a 403 response.
func Accept(w http.ResponseWriter, r *http.Request, o AcceptOptions) (*websocket.Conn, error) {
	if err := CheckOrigin(r, o.PublicOrigin, o.RequireOrigin); err != nil {
		http.Error(w, "origin rejected", http.StatusForbidden)
		return nil, err
	}
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		// The Origin was checked above against the full scheme and host; this is the same host.
		OriginPatterns: []string{o.PublicOrigin.Host},
	})
	if err != nil {
		return nil, fmt.Errorf("wsx: accept: %w", err)
	}
	conn.SetReadLimit(MaxMessageBytes)
	return conn, nil
}

// Keepalive pings every interval and returns when a pong is late or ctx ends. The caller must be
// reading from conn, or pongs are never processed.
func Keepalive(ctx context.Context, conn *websocket.Conn, interval, timeout time.Duration) error {
	t := time.NewTicker(interval)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return fmt.Errorf("wsx: keepalive: %w", ctx.Err())
		case <-t.C:
			pingCtx, cancel := context.WithTimeout(ctx, timeout)
			err := conn.Ping(pingCtx)
			cancel()
			if err != nil {
				return fmt.Errorf("wsx: ping: %w", err)
			}
		}
	}
}
