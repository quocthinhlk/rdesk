package app_test

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	identityhandler "github.com/quocthinhlk/rdesk/server/internal/identity/handler"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
)

type fakeDB struct{ err error }

// fakeAuth accepts the cookie value "rds_ok" as a signed-in session.
type fakeAuth struct{}

func (fakeAuth) Authenticate(_ context.Context, token string) (authz.Principal, error) {
	if token != "rds_ok" {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	return authz.Principal{UserID: ids.New(), OrgID: ids.New(), SessionID: ids.New(), MFAPassed: true}, nil
}

func (f *fakeDB) Ping(context.Context) error { return f.err }

func newServer(t *testing.T, role app.Role, db *fakeDB) *httptest.Server {
	t.Helper()
	env := map[string]string{
		"RDESK_ENV":          "dev",
		"RDESK_PUBLIC_URL":   "http://localhost:8080",
		"RDESK_DATABASE_URL": "postgres://x@localhost/x",
		"RDESK_DATA_KEY":     "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
	}
	cfg, err := config.Load(func(k string) (string, bool) { v, ok := env[k]; return v, ok })
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(app.NewHandler(app.Options{
		Config: cfg, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Metrics: metrics.New(), DB: db, Role: role,
		Identity: identityhandler.New(nil), Auth: fakeAuth{},
	}))
	t.Cleanup(srv.Close)
	return srv
}

func do(t *testing.T, srv *httptest.Server, method, path string) (int, map[string]any) {
	t.Helper()
	return doWith(t, srv, method, path, "")
}

func doWith(t *testing.T, srv *httptest.Server, method, path, cookie string) (int, map[string]any) {
	t.Helper()
	req, _ := http.NewRequest(method, srv.URL+path, strings.NewReader("{}"))
	req.Header.Set("Content-Type", "application/json")
	if method != http.MethodGet {
		req.Header.Set("X-RDesk-Request", "1")
	}
	if cookie != "" {
		req.AddCookie(&http.Cookie{Name: identityhandler.CookieName, Value: cookie}) //nolint:gosec // request cookie; attributes apply to Set-Cookie only
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var body map[string]any
	_ = json.NewDecoder(res.Body).Decode(&body)
	return res.StatusCode, body
}

func TestHealthAndReadiness(t *testing.T) {
	db := &fakeDB{}
	srv := newServer(t, app.RoleAll, db)
	if code, body := do(t, srv, "GET", "/healthz"); code != 200 || body["status"] != "ok" {
		t.Fatalf("healthz: %d %v", code, body)
	}
	if code, _ := do(t, srv, "GET", "/readyz"); code != 200 {
		t.Fatalf("readyz: %d", code)
	}
	db.err = errors.New("connection refused")
	if code, body := do(t, srv, "GET", "/readyz"); code != 503 || body["status"] != "unavailable" {
		t.Fatalf("readyz with db down: %d %v", code, body)
	}
	if code, _ := do(t, srv, "GET", "/healthz"); code != 200 {
		t.Fatalf("healthz with db down: %d", code)
	}
}

// Every operation without a module handler answers 501 problem+json.
var operations = []struct{ method, path string }{
	{"GET", "/v1/devices"},
	{"GET", "/v1/devices/0194d1a0-0000-7000-8000-000000000001"},
	{"PATCH", "/v1/devices/0194d1a0-0000-7000-8000-000000000001"},
	{"POST", "/v1/devices/0194d1a0-0000-7000-8000-000000000001/sessions"},
	{"POST", "/v1/devices/0194d1a0-0000-7000-8000-000000000001/sessions/takeover"},
	{"GET", "/v1/sessions/0194d1a0-0000-7000-8000-000000000001"},
	{"DELETE", "/v1/sessions/0194d1a0-0000-7000-8000-000000000001"},
	{"POST", "/v1/agent/enroll/preview"}, {"POST", "/v1/agent/enroll"},
	{"GET", "/v1/agent/ws"}, {"GET", "/v1/viewer/ws"},
}

func TestUnimplementedOperationsAnswer501(t *testing.T) {
	srv := newServer(t, app.RoleAll, &fakeDB{})
	for _, op := range operations {
		code, body := doWith(t, srv, op.method, op.path, "rds_ok")
		if code != 501 || body["code"] != "not_implemented" {
			t.Errorf("%s %s: %d %v", op.method, op.path, code, body)
		}
	}
}

func TestMissingCSRFHeaderIsRejected(t *testing.T) {
	srv := newServer(t, app.RoleAll, &fakeDB{})
	res, err := http.Post(srv.URL+"/v1/auth/logout", "application/json", strings.NewReader("{}"))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var body map[string]any
	_ = json.NewDecoder(res.Body).Decode(&body)
	if res.StatusCode != 403 || body["code"] != "origin_rejected" {
		t.Fatalf("status %d %v", res.StatusCode, body)
	}
}

func TestProtectedOperationsNeedASession(t *testing.T) {
	srv := newServer(t, app.RoleAll, &fakeDB{})
	protected := []struct{ method, path string }{
		{"GET", "/v1/me"}, {"POST", "/v1/auth/logout"}, {"POST", "/v1/auth/totp"}, {"GET", "/v1/devices"},
		{"DELETE", "/v1/sessions/0194d1a0-0000-7000-8000-000000000001"},
	}
	for _, op := range protected {
		code, body := doWith(t, srv, op.method, op.path, "rds_forged")
		if code != 401 || body["code"] != "unauthenticated" {
			t.Errorf("%s %s: %d %v", op.method, op.path, code, body)
		}
	}
}

func TestRoles(t *testing.T) {
	api := newServer(t, app.RoleAPI, &fakeDB{})
	if code, _ := do(t, api, "GET", "/v1/agent/ws"); code != 404 {
		t.Errorf("api role serves WS: %d", code)
	}
	if code, _ := doWith(t, api, "GET", "/v1/devices", "rds_ok"); code != 501 {
		t.Errorf("api role misses REST: %d", code)
	}
	gw := newServer(t, app.RoleGateway, &fakeDB{})
	if code, _ := doWith(t, gw, "GET", "/v1/devices", "rds_ok"); code != 404 {
		t.Errorf("gateway role serves REST: %d", code)
	}
	if code, _ := do(t, gw, "GET", "/healthz"); code != 200 {
		t.Errorf("gateway role misses health: %d", code)
	}
	if _, err := app.ParseRole("worker"); err == nil {
		t.Error("ParseRole accepted worker")
	}
}

func TestMetricsAreNotOnThePublicPort(t *testing.T) {
	srv := newServer(t, app.RoleAll, &fakeDB{})
	if code, _ := do(t, srv, "GET", "/metrics"); code != 404 {
		t.Fatalf("/metrics on the public handler: %d", code)
	}
}
