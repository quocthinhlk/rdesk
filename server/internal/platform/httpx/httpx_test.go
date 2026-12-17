package httpx_test

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
)

func decode(t *testing.T, res *http.Response) map[string]any {
	t.Helper()
	if ct := res.Header.Get("Content-Type"); ct != "application/problem+json" {
		t.Fatalf("Content-Type = %q", ct)
	}
	var body map[string]any
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	return body
}

func TestWriteError(t *testing.T) {
	cases := []struct {
		err    error
		status int
		code   string
	}{
		{apperr.ErrNotImplemented, 501, "not_implemented"},
		{apperr.RateLimited(1500 * time.Millisecond), 429, "rate_limited"},
		{&apperr.Error{Kind: apperr.KindConflict, Code: "session_active", Extra: map[string]any{"holder": "x"}}, 409, "session_active"},
		{errors.New("pq: password=hunter2 failed"), 500, "internal"},
	}
	for _, tc := range cases {
		rec := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		httpx.WriteError(rec, r, tc.err)
		res := rec.Result()
		body := decode(t, res)
		if res.StatusCode != tc.status || body["code"] != tc.code || body["status"] != float64(tc.status) {
			t.Errorf("%v: got %d %v", tc.err, res.StatusCode, body)
		}
		if strings.Contains(rec.Body.String(), "hunter2") {
			t.Errorf("internal error leaked: %s", rec.Body.String())
		}
		if tc.status == 429 && res.Header.Get("Retry-After") != "2" {
			t.Errorf("Retry-After = %q", res.Header.Get("Retry-After"))
		}
		if tc.code == "session_active" && body["holder"] != "x" {
			t.Errorf("extra member missing: %v", body)
		}
	}
}

func TestRealIP(t *testing.T) {
	trusted := []netip.Prefix{netip.MustParsePrefix("10.0.0.0/8")}
	var got netip.Addr
	h := httpx.RealIP(trusted)(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		got = httpx.ClientIP(r.Context())
	}))
	cases := []struct{ remote, xff, want string }{
		{"203.0.113.9:5000", "1.2.3.4", "203.0.113.9"},             // untrusted peer: header ignored
		{"10.0.0.2:5000", "1.2.3.4", "1.2.3.4"},                    // trusted proxy
		{"10.0.0.2:5000", "6.6.6.6, 1.2.3.4, 10.0.0.3", "1.2.3.4"}, // spoofed left-most entry skipped
		{"10.0.0.2:5000", "", "10.0.0.2"},
	}
	for _, tc := range cases {
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		r.RemoteAddr = tc.remote
		if tc.xff != "" {
			r.Header.Set("X-Forwarded-For", tc.xff)
		}
		h.ServeHTTP(httptest.NewRecorder(), r)
		if got.String() != tc.want {
			t.Errorf("%s / %q: got %s, want %s", tc.remote, tc.xff, got, tc.want)
		}
	}
}

func TestRouterMiddleware(t *testing.T) {
	r := httpx.NewRouter(httpx.RouterOptions{Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), HSTS: true})
	r.Get("/panic", func(http.ResponseWriter, *http.Request) { panic("boom") })
	srv := httptest.NewServer(r)
	defer srv.Close()

	res, err := http.Get(srv.URL + "/panic")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != 500 || decode(t, res)["code"] != "internal" {
		t.Fatalf("panic: %d", res.StatusCode)
	}
	for _, h := range []string{"X-Content-Type-Options", "Strict-Transport-Security", "Content-Security-Policy", httpx.RequestIDHeader} {
		if res.Header.Get(h) == "" {
			t.Errorf("missing %s", h)
		}
	}

	res2, err := http.Get(srv.URL + "/nope")
	if err != nil {
		t.Fatal(err)
	}
	defer res2.Body.Close()
	if res2.StatusCode != 404 || decode(t, res2)["code"] != "not_found" {
		t.Fatalf("404: %d", res2.StatusCode)
	}
}
