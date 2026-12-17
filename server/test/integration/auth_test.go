//go:build integration

package integration_test

import (
	"context"
	"net/http"
	"regexp"
	"strings"
	"testing"
	"time"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/testkit"
)

func login(e *testkit.Env, email, password string) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/login", Body: map[string]string{"email": email, "password": password}})
}

func totp(e *testkit.Env, session, code string) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/totp", Session: session, Body: map[string]string{"code": code}})
}

func me(e *testkit.Env, session string) *testkit.Response {
	return e.Do(testkit.Request{Method: "GET", Path: "/v1/me", Session: session})
}

func expect(t *testing.T, r *testkit.Response, status int, code string) {
	t.Helper()
	if r.Status != status || (code != "" && r.Body["code"] != code) {
		t.Fatalf("got %d %v, want %d %s", r.Status, r.Body, status, code)
	}
}

func auditActions(t *testing.T, e *testkit.Env, u testkit.User) map[string]int {
	t.Helper()
	rows, err := e.Services.Audit.List(context.Background(), u.OrgID, 100)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]int{}
	for _, r := range rows {
		out[r.Action]++
	}
	return out
}

func TestFullLoginFlow(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "Owner@Example.com")

	pre := login(e, "owner@example.com", u.Password) // email case does not matter
	expect(t, pre, 200, "")
	if pre.Body["mfa_required"] != true {
		t.Fatalf("body %v", pre.Body)
	}
	cookie := pre.Header.Get("Set-Cookie")
	for _, attr := range []string{"__Host-rdesk_session=rds_", "Path=/", "HttpOnly", "Secure", "SameSite=Strict"} {
		if !strings.Contains(cookie, attr) {
			t.Errorf("cookie %q lacks %s", cookie, attr)
		}
	}
	if strings.Contains(strings.ToLower(cookie), "domain=") {
		t.Errorf("__Host- cookie must not have Domain: %q", cookie)
	}

	// The pre-MFA session opens nothing but the TOTP step.
	expect(t, me(e, pre.Session()), 401, "unauthenticated")

	full := totp(e, pre.Session(), e.TOTP(u))
	expect(t, full, 200, "")
	if full.Session() == "" || full.Session() == pre.Session() {
		t.Fatal("the token was not replaced after MFA (session fixation)")
	}
	if !strings.Contains(full.Header.Get("Set-Cookie"), "HttpOnly") {
		t.Fatal("new cookie lacks attributes")
	}
	user, _ := full.Body["user"].(map[string]any)
	if user["email"] != "owner@example.com" {
		t.Fatalf("totp body %v", full.Body)
	}

	r := me(e, full.Session())
	expect(t, r, 200, "")
	org, _ := r.Body["org"].(map[string]any)
	user, _ = r.Body["user"].(map[string]any)
	if org["id"] != u.OrgID.String() || org["name"] != "Home" || user["id"] != u.ID.String() {
		t.Fatalf("/v1/me = %v", r.Body)
	}

	// The pre-MFA token is dead.
	expect(t, totp(e, pre.Session(), e.TOTP(u)), 401, "unauthenticated")

	out := e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/logout", Session: full.Session()})
	expect(t, out, 204, "")
	if !strings.Contains(out.Header.Get("Set-Cookie"), "Max-Age=0") {
		t.Fatalf("logout cookie %q", out.Header.Get("Set-Cookie"))
	}
	expect(t, me(e, full.Session()), 401, "unauthenticated")

	got := auditActions(t, e, u)
	for _, a := range []string{auditsvc.ActionUserCreated, auditsvc.ActionLoginSuccess, auditsvc.ActionLogout} {
		if got[a] == 0 {
			t.Errorf("audit lacks %s: %v", a, got)
		}
	}
}

func TestWrongPasswordAndUnknownEmailLookAlike(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")

	wrong := login(e, u.Email, "not-the-password")
	unknown := login(e, "nobody@example.com", "whatever-password")
	expect(t, wrong, 401, "invalid_credentials")
	expect(t, unknown, 401, "invalid_credentials")
	if wrong.Body["detail"] != unknown.Body["detail"] || wrong.Session() != "" || unknown.Session() != "" {
		t.Fatalf("responses differ: %v / %v", wrong.Body, unknown.Body)
	}
	if auditActions(t, e, u)[auditsvc.ActionLoginFailure] != 1 {
		t.Fatal("failure not audited")
	}
}

func TestWrongAndReusedTOTP(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")

	pre := login(e, u.Email, u.Password)
	code := e.TOTP(u)
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	expect(t, totp(e, pre.Session(), wrong), 401, "totp_invalid")
	expect(t, totp(e, pre.Session(), "not-a-code"), 401, "totp_invalid")
	expect(t, totp(e, pre.Session(), code), 200, "")

	// Same code again, in the same 30-second step, on a new login: refused.
	pre2 := login(e, u.Email, u.Password)
	expect(t, totp(e, pre2.Session(), code), 401, "totp_invalid")
	// The previous step's code is refused too, though it is within the drift window.
	e.NextStep()
	expect(t, totp(e, pre2.Session(), identitysvc.TOTPCode(u.Secret, e.Clock.Now().Add(-30*time.Second))), 401, "totp_invalid")
	expect(t, totp(e, pre2.Session(), e.TOTP(u)), 200, "")

	if auditActions(t, e, u)[auditsvc.ActionTOTPFailure] != 4 {
		t.Fatalf("audit: %v", auditActions(t, e, u))
	}
}

func TestRecoveryCode(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")
	rc := u.RecoveryCodes[3]

	pre := login(e, u.Email, u.Password)
	expect(t, totp(e, pre.Session(), strings.ToUpper(rc)), 200, "")

	pre2 := login(e, u.Email, u.Password)
	expect(t, totp(e, pre2.Session(), rc), 401, "totp_invalid") // single use
	expect(t, totp(e, pre2.Session(), u.RecoveryCodes[4]), 200, "")
}

func TestSessionExpiry(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")

	t.Run("idle", func(t *testing.T) {
		s := e.SignIn(u)
		e.Clock.Advance(e.Config.SessionIdleTTL - time.Minute)
		expect(t, me(e, s), 200, "") // activity moves last_seen_at
		e.Clock.Advance(e.Config.SessionIdleTTL - time.Minute)
		expect(t, me(e, s), 200, "")
		e.Clock.Advance(e.Config.SessionIdleTTL)
		expect(t, me(e, s), 401, "unauthenticated")
	})

	t.Run("absolute", func(t *testing.T) {
		s := e.SignIn(u)
		start := e.Clock.Now()
		for e.Clock.Now().Sub(start) < e.Config.SessionAbsoluteTTL-time.Hour {
			expect(t, me(e, s), 200, "")
			e.Clock.Advance(time.Hour)
		}
		e.Clock.Set(start.Add(e.Config.SessionAbsoluteTTL))
		expect(t, me(e, s), 401, "unauthenticated")
	})

	t.Run("pre-MFA session lasts five minutes", func(t *testing.T) {
		e.NextStep()
		pre := login(e, u.Email, u.Password)
		e.Clock.Advance(5 * time.Minute)
		expect(t, totp(e, pre.Session(), e.TOTP(u)), 401, "unauthenticated")
	})
}

func TestCSRFAndOrigin(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")
	body := map[string]string{"email": u.Email, "password": u.Password}

	r := e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/login", Body: body, NoCSRF: true,
		Headers: map[string]string{"Origin": testkit.PublicURL}})
	expect(t, r, 403, "origin_rejected")

	r = e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/login", Body: body,
		Headers: map[string]string{"Origin": "https://evil.example.com"}})
	expect(t, r, 403, "origin_rejected")

	s := e.SignIn(u)
	r = e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/logout", Session: s, Headers: map[string]string{"Origin": "https://evil.example.com"}})
	expect(t, r, 403, "origin_rejected")
	expect(t, me(e, s), 200, "") // the forged logout did nothing
}

func TestAccountLock(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")

	for i := 0; i < 9; i++ {
		expect(t, login(e, u.Email, "wrong-password"), 401, "invalid_credentials")
	}
	// The tenth failure is a TOTP failure: both steps count.
	pre := login(e, u.Email, u.Password)
	expect(t, pre, 200, "")
	e.Clock.Advance(time.Minute) // refill the rate limiter; the lock is 15 minutes
	expect(t, totp(e, pre.Session(), "000001"), 401, "totp_invalid")

	e.NextStep()
	expect(t, login(e, u.Email, u.Password), 401, "invalid_credentials") // correct password, locked
	if auditActions(t, e, u)[auditsvc.ActionLocked] != 1 {
		t.Fatalf("lock not audited: %v", auditActions(t, e, u))
	}

	e.Clock.Advance(15 * time.Minute)
	e.SignIn(u)
}

func TestRateLimit(t *testing.T) {
	e := testkit.New(t)
	var last *testkit.Response
	for i := 0; i < 11; i++ {
		last = login(e, "nobody@example.com", "whatever-password")
	}
	expect(t, last, 429, "rate_limited")
	if last.Header.Get("Retry-After") == "" {
		t.Fatal("no Retry-After")
	}
	// Another account from the same IP is limited too (per-IP bucket).
	expect(t, login(e, "other@example.com", "whatever-password"), 429, "rate_limited")
	e.Clock.Advance(time.Minute)
	expect(t, login(e, "nobody@example.com", "whatever-password"), 401, "invalid_credentials")
}

func TestOrganizationIsolation(t *testing.T) {
	e := testkit.New(t)
	a := e.CreateOrgUser("Org A", "a@example.com")
	b := e.CreateOrgUser("Org B", "b@example.com")

	sa, sb := e.SignIn(a), e.SignIn(b)
	orgOf := func(s string) any { org, _ := me(e, s).Body["org"].(map[string]any); return org["id"] }
	if orgOf(sa) != a.OrgID.String() || orgOf(sb) != b.OrgID.String() {
		t.Fatal("a session sees another organization")
	}

	// A principal claiming org A for user B is refused by the service layer.
	meOf := func(ctx context.Context) error {
		p, _ := authz.FromContext(ctx)
		_, err := e.Services.Identity.Me(ctx, p)
		return err
	}
	testkit.AssertCrossTenantDenied(t, testkit.AsUser(a, a.OrgID), testkit.AsUser(b, a.OrgID), meOf)

	// Revoking every session of A leaves B signed in.
	if n, err := e.Services.Identity.RevokeAllSessions(context.Background(), a.Email); err != nil || n == 0 {
		t.Fatalf("revoke: %d %v", n, err)
	}
	expect(t, me(e, sa), 401, "unauthenticated")
	expect(t, me(e, sb), 200, "")
	if auditActions(t, e, b)[auditsvc.ActionSessionsRevoked] != 0 {
		t.Fatal("org B sees org A's audit")
	}
}

func TestAdminResets(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")
	ctx := context.Background()
	s := e.SignIn(u)

	if err := e.Services.Identity.ResetPassword(ctx, u.Email, "short"); err == nil {
		t.Fatal("short password accepted")
	}
	if err := e.Services.Identity.ResetPassword(ctx, u.Email, "brand-new-password"); err != nil {
		t.Fatal(err)
	}
	expect(t, me(e, s), 401, "unauthenticated") // sessions revoked
	expect(t, login(e, u.Email, u.Password), 401, "invalid_credentials")
	u.Password = "brand-new-password"

	enr, _ := identitysvc.NewEnrollment(u.Email, nil)
	if err := e.Services.Identity.ResetTOTP(ctx, enr); err != nil {
		t.Fatal(err)
	}
	old := u.Secret
	u.Secret = enr.Secret
	pre := login(e, u.Email, u.Password)
	expect(t, totp(e, pre.Session(), identitysvc.TOTPCode(old, e.Clock.Now())), 401, "totp_invalid")
	expect(t, totp(e, pre.Session(), u.RecoveryCodes[0]), 401, "totp_invalid") // old recovery codes gone
	e.NextStep()
	expect(t, totp(e, pre.Session(), e.TOTP(u)), 200, "")
	if auditActions(t, e, u)[auditsvc.ActionTOTPReset] != 1 {
		t.Fatal("TOTP reset not audited")
	}
}

// Logs never contain the password, a code, a token or the TOTP secret (CLAUDE.md §7.3).
func TestLogsHoldNoSecrets(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner@example.com")

	login(e, u.Email, "wrong-password-xyz")
	pre := login(e, u.Email, u.Password)
	bad := totp(e, pre.Session(), "123450")
	code := e.TOTP(u)
	full := totp(e, pre.Session(), code)
	if full.Status != http.StatusOK && bad.Status == http.StatusOK {
		t.Fatal("flow failed")
	}
	me(e, full.Session())
	e.Do(testkit.Request{Method: "POST", Path: "/v1/auth/logout", Session: full.Session()})

	logs := e.Logs.String()
	if !strings.Contains(logs, "/v1/auth/login") {
		t.Fatal("no access log captured")
	}
	enr, _ := identitysvc.NewEnrollment(u.Email, u.Secret)
	secrets := map[string]string{
		"password": u.Password, "wrong password": "wrong-password-xyz",
		"pre-MFA token": pre.Session(), "session token": full.Session(),
		"token without prefix": strings.TrimPrefix(full.Session(), identitysvc.SessionTokenPrefix),
		"recovery code":        u.RecoveryCodes[0], "TOTP secret": enr.SecretBase32(),
	}
	for name, s := range secrets {
		if strings.Contains(logs, s) {
			t.Errorf("logs contain the %s", name)
		}
	}
	// Six-digit codes are matched as whole numbers, so digits inside timestamps do not count.
	for name, c := range map[string]string{"TOTP code": code, "wrong code": "123450"} {
		if regexp.MustCompile(`(^|[^0-9])` + c + `([^0-9]|$)`).MatchString(logs) {
			t.Errorf("logs contain the %s", name)
		}
	}
}
