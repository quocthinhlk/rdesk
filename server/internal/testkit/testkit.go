// Package testkit builds a server on a real PostgreSQL (testcontainers) for integration tests:
// organizations, users, sessions and HTTP helpers. Later modules reuse it, including
// AssertCrossTenantDenied.
package testkit

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	deviceshandler "github.com/quocthinhlk/rdesk/server/internal/devices/handler"
	"github.com/quocthinhlk/rdesk/server/internal/gateway"
	identityhandler "github.com/quocthinhlk/rdesk/server/internal/identity/handler"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db/dbtest"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	remotehandler "github.com/quocthinhlk/rdesk/server/internal/remote/handler"
)

// PublicURL is the origin of the test server.
const PublicURL = "https://rdesk.test"

// Start is the fake clock's initial time.
var Start = time.Date(2027, 1, 4, 9, 0, 0, 0, time.UTC)

// Env is one isolated server: its own database, fake clock and captured logs.
type Env struct {
	T        testing.TB
	Pool     *pgxpool.Pool
	Clock    *clock.Fake
	Config   *config.Config
	Services *app.Services
	Gateway  *gateway.Gateway
	Metrics  *metrics.Registry
	Logs     *SafeBuffer
	Server   *httptest.Server
}

// SafeBuffer is a bytes.Buffer safe for concurrent writes.
type SafeBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *SafeBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p) //nolint:wrapcheck // io.Writer contract
}

func (b *SafeBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

// FastPasswordParams keep tests quick; production uses identitysvc.DefaultPasswordParams.
var FastPasswordParams = identitysvc.PasswordParams{MemoryKiB: 1024, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32}

// New starts an Env. extraEnv overrides RDESK_* variables.
func New(t testing.TB, extraEnv ...string) *Env {
	t.Helper()
	env := map[string]string{
		"RDESK_ENV":          "dev",
		"RDESK_PUBLIC_URL":   PublicURL,
		"RDESK_DATABASE_URL": "postgres://unused@localhost/unused",
		"RDESK_DATA_KEY":     base64.StdEncoding.EncodeToString(bytes.Repeat([]byte{42}, 32)),
		// Generous, so that a test is not limited by accident; a rate-limit test lowers it.
		"RDESK_ENROLL_RATE": "1000/1m",
	}
	for _, kv := range extraEnv {
		k, v, _ := strings.Cut(kv, "=")
		env[k] = v
	}
	cfg, err := config.Load(func(k string) (string, bool) { v, ok := env[k]; return v, ok })
	if err != nil {
		t.Fatal(err)
	}
	e := &Env{T: t, Pool: dbtest.NewPool(t), Clock: clock.NewFake(Start), Config: cfg, Logs: &SafeBuffer{}}

	svcCfg := app.DefaultServicesConfig(cfg)
	svcCfg.Identity.Password = FastPasswordParams
	e.Metrics = metrics.New()
	e.Services, err = app.NewServices(e.Pool, e.Clock, cfg.DataKeyBytes, svcCfg, e.Metrics)
	if err != nil {
		t.Fatal(err)
	}
	logger := slog.New(slog.NewJSONHandler(e.Logs, &slog.HandlerOptions{Level: slog.LevelDebug}))

	gwCfg := gateway.DefaultConfig(cfg, identityhandler.CookieName)
	gwCfg.SweepInterval = 10 * time.Millisecond // deadlines follow the fake clock; check often in real time
	gwCfg.RevalidateEvery = 24 * time.Hour
	e.Gateway = gateway.New(gateway.Deps{
		Config: gwCfg, Clock: e.Clock, Logger: logger, Metrics: e.Metrics, Devices: e.Services.Devices,
		Sessions: e.Services.Remote, Auth: e.Services.Identity, Bus: e.Services.Bus, Tracker: e.Services.Tracker, Pool: e.Pool,
	})
	ctx, stop := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		defer close(done)
		_ = e.Gateway.Run(ctx)
	}()
	// Cleanups run last in, first out: the gateway stops before the server and the database go.
	t.Cleanup(func() { stop(); <-done })

	e.Server = httptest.NewServer(app.NewHandler(app.Options{
		Config: cfg, Logger: logger, Metrics: e.Metrics, DB: e.Pool, Role: app.RoleAll,
		Identity: identityhandler.New(e.Services.Identity), Auth: e.Services.Identity,
		Devices:  deviceshandler.New(e.Services.Devices).WithEnricher(app.NewDeviceEnricher(e.Services)),
		Sessions: remotehandler.New(e.Services.Remote),
		Gateway:  e.Gateway,
	}))
	t.Cleanup(e.Server.Close)
	return e
}

// WSURL returns the WebSocket URL of path on the test server.
func (e *Env) WSURL(path string) string {
	return "ws" + strings.TrimPrefix(e.Server.URL, "http") + path
}

// User is a bootstrapped user with everything needed to sign in.
type User struct {
	ID            uuid.UUID
	OrgID         uuid.UUID
	OrgName       string
	Username      string
	Password      string
	Secret        []byte
	RecoveryCodes []string
}

// CreateOrgUser bootstraps an organization and its owner through the service layer.
func (e *Env) CreateOrgUser(orgName, username string) User {
	e.T.Helper()
	enr, err := identitysvc.NewEnrollment(username, nil)
	if err != nil {
		e.T.Fatal(err)
	}
	password := "pw-" + uuid.NewString()[:12]
	res, err := e.Services.Identity.Bootstrap(context.Background(), orgName, password, enr)
	if err != nil {
		e.T.Fatal(err)
	}
	return User{ID: res.UserID, OrgID: res.OrgID, OrgName: orgName, Username: username, Password: password,
		Secret: enr.Secret, RecoveryCodes: enr.RecoveryCodes}
}

// TOTP returns the user's current code.
func (e *Env) TOTP(u User) string { return identitysvc.TOTPCode(u.Secret, e.Clock.Now()) }

// NextStep moves the clock to the next TOTP step, so a new code can be used.
func (e *Env) NextStep() { e.Clock.Advance(30 * time.Second) }

// AsUser returns a context signed in as u in org (normally u.OrgID), without a web session.
func AsUser(u User, org uuid.UUID) context.Context {
	return authz.WithPrincipal(context.Background(), authz.Principal{UserID: u.ID, OrgID: org, MFAPassed: true})
}

// Response is a decoded HTTP response.
type Response struct {
	Status  int
	Header  http.Header
	Body    map[string]any
	Cookies []*http.Cookie
	// Raw is the undecoded body, for endpoints that answer an array.
	Raw []byte
}

// RawArray decodes a JSON array body.
func (r *Response) RawArray() ([]map[string]any, bool) {
	var out []map[string]any
	if err := json.Unmarshal(r.Raw, &out); err != nil {
		return nil, false
	}
	return out, true
}

// Session returns the value of the session cookie set by the response, or "".
func (r *Response) Session() string {
	for _, c := range r.Cookies {
		if c.Name == identityhandler.CookieName {
			return c.Value
		}
	}
	return ""
}

// Request describes an HTTP call. Defaults: Origin = PublicURL and X-RDesk-Request: 1 on non-GET.
type Request struct {
	Method  string
	Path    string
	Body    any
	Session string
	Headers map[string]string
	// NoCSRF leaves out the default Origin and X-RDesk-Request headers.
	NoCSRF bool
}

// Do sends r to the test server.
func (e *Env) Do(r Request) *Response {
	e.T.Helper()
	var body io.Reader
	if r.Body != nil {
		b, err := json.Marshal(r.Body)
		if err != nil {
			e.T.Fatal(err)
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(context.Background(), r.Method, e.Server.URL+r.Path, body)
	if err != nil {
		e.T.Fatal(err)
	}
	if r.Body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if !r.NoCSRF {
		req.Header.Set("Origin", PublicURL)
		if r.Method != http.MethodGet {
			req.Header.Set("X-RDesk-Request", "1")
		}
	}
	for k, v := range r.Headers {
		req.Header.Set(k, v)
	}
	if r.Session != "" {
		req.AddCookie(&http.Cookie{Name: identityhandler.CookieName, Value: r.Session}) //nolint:gosec // request cookie; attributes apply to Set-Cookie only
	}
	res, err := e.Server.Client().Do(req)
	if err != nil {
		e.T.Fatal(err)
	}
	defer func() { _ = res.Body.Close() }()
	out := &Response{Status: res.StatusCode, Header: res.Header, Cookies: res.Cookies()}
	raw, _ := io.ReadAll(res.Body)
	out.Raw = raw
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out.Body)
	}
	return out
}

// Login runs the password step and returns the pre-MFA session token.
func (e *Env) Login(u User) *Response {
	e.T.Helper()
	return e.Do(Request{Method: "POST", Path: "/v1/auth/login", Body: map[string]string{"username": u.Username, "password": u.Password}})
}

// SignIn runs both steps and returns the full session token. It moves the clock to the next TOTP
// step afterwards, so the next SignIn has a fresh code.
func (e *Env) SignIn(u User) string {
	e.T.Helper()
	pre := e.Login(u)
	if pre.Status != http.StatusOK || pre.Session() == "" {
		e.T.Fatalf("login: %d %v", pre.Status, pre.Body)
	}
	res := e.Do(Request{Method: "POST", Path: "/v1/auth/totp", Session: pre.Session(), Body: map[string]string{"code": e.TOTP(u)}})
	if res.Status != http.StatusOK || res.Session() == "" {
		e.T.Fatalf("totp: %d %v", res.Status, res.Body)
	}
	e.NextStep()
	return res.Session()
}

// AssertCrossTenantDenied checks organization isolation. access must succeed for owner, a context
// of the organization that owns the resource, and must fail with not_found or forbidden for
// stranger, a context of another organization. Use it for every org-scoped operation.
func AssertCrossTenantDenied(t testing.TB, owner, stranger context.Context, access func(ctx context.Context) error) { //nolint:revive // t first, as in every test helper
	t.Helper()
	if err := access(owner); err != nil {
		t.Fatalf("owner was denied: %v", err)
	}
	err := access(stranger)
	if err == nil {
		t.Fatal("another organization was allowed")
	}
	if !apperr.IsKind(err, apperr.KindNotFound) && !apperr.IsKind(err, apperr.KindForbidden) {
		t.Fatalf("another organization got %v, want not_found or forbidden", err)
	}
}
