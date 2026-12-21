//go:build integration

package integration_test

import (
	"context"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"

	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/testkit"
)

// webAccount is an account signed in through the web flow: password, TOTP setup.
type webAccount struct {
	username, password string
	secret             []byte
	recovery           []string
	session            string
}

func post(e *testkit.Env, session, path string, body any) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: path, Session: session, Body: body})
}

func get(e *testkit.Env, session, path string) *testkit.Response {
	return e.Do(testkit.Request{Method: "GET", Path: path, Session: session})
}

func del(e *testkit.Env, session, path string) *testkit.Response {
	return e.Do(testkit.Request{Method: "DELETE", Path: path, Session: session})
}

// setUpTOTP signs in an account without TOTP: password, setup, confirm.
func setUpTOTP(t *testing.T, e *testkit.Env, username, password string) webAccount {
	t.Helper()
	pre := login(e, username, password)
	if pre.Status != http.StatusOK || pre.Body["totp_setup_required"] != true {
		t.Fatalf("login: %d %v", pre.Status, pre.Body)
	}
	// The normal TOTP step is refused until TOTP is set up.
	expect(t, totp(e, pre.Session(), "123456"), 409, "totp_setup_required")
	expect(t, post(e, pre.Session(), "/v1/auth/totp/setup/confirm", map[string]string{"code": "123456"}), 409, "totp_setup_missing")

	setup := post(e, pre.Session(), "/v1/auth/totp/setup", nil)
	if setup.Status != http.StatusOK || setup.Body["qr_png"] == "" || setup.Body["otpauth_uri"] == "" {
		t.Fatalf("setup: %d %v", setup.Status, setup.Body)
	}
	secret, err := identitysvc.ParseTOTPSecret(setup.Body["secret"].(string))
	if err != nil {
		t.Fatal(err)
	}
	expect(t, post(e, pre.Session(), "/v1/auth/totp/setup/confirm", map[string]string{"code": wrongCode(identitysvc.TOTPCode(secret, e.Clock.Now()))}), 401, "totp_invalid")
	res := post(e, pre.Session(), "/v1/auth/totp/setup/confirm", map[string]string{"code": identitysvc.TOTPCode(secret, e.Clock.Now())})
	if res.Status != http.StatusOK || res.Session() == "" {
		t.Fatalf("confirm: %d %v", res.Status, res.Body)
	}
	raw, _ := res.Body["recovery_codes"].([]any)
	codes := make([]string, 0, len(raw))
	for _, c := range raw {
		codes = append(codes, c.(string))
	}
	if len(codes) != identitysvc.RecoveryCodeCount {
		t.Fatalf("recovery codes: %v", res.Body)
	}
	// The pre-MFA session is gone.
	expect(t, me(e, pre.Session()), 401, "unauthenticated")
	e.NextStep()
	return webAccount{username: username, password: password, secret: secret, recovery: codes, session: res.Session()}
}

func wrongCode(c string) string {
	if c == "000000" {
		return "111111"
	}
	return "000000"
}

// signInAgain runs both normal steps for an account that has TOTP.
func (w webAccount) signInAgain(t *testing.T, e *testkit.Env) string {
	t.Helper()
	pre := login(e, w.username, w.password)
	if pre.Status != http.StatusOK || pre.Body["totp_setup_required"] != false {
		t.Fatalf("login: %d %v", pre.Status, pre.Body)
	}
	res := totp(e, pre.Session(), identitysvc.TOTPCode(w.secret, e.Clock.Now()))
	if res.Status != http.StatusOK {
		t.Fatalf("totp: %d %v", res.Status, res.Body)
	}
	e.NextStep()
	return res.Session()
}

func changePassword(t *testing.T, e *testkit.Env, w *webAccount, next string) {
	t.Helper()
	r := post(e, w.session, "/v1/me/password", map[string]string{"current_password": w.password, "new_password": next})
	if r.Status != http.StatusNoContent {
		t.Fatalf("change password: %d %v", r.Status, r.Body)
	}
	w.password = next
}

// platformAdmin seeds admin/123456 and finishes its first sign-in.
func platformAdmin(t *testing.T, e *testkit.Env) webAccount {
	t.Helper()
	if _, err := e.Services.Identity.EnsurePlatformAdmin(context.Background()); err != nil {
		t.Fatal(err)
	}
	w := setUpTOTP(t, e, "admin", "123456")
	changePassword(t, e, &w, "admin-password-1")
	return w
}

func readUntilClose(t *testing.T, c *websocket.Conn) websocket.StatusCode {
	t.Helper()
	for range 20 {
		if _, code := readAgent(t, c); code != 0 {
			return code
		}
	}
	t.Fatal("agent socket did not close")
	return 0
}

func TestSeededAdminFirstSignIn(t *testing.T) {
	e := testkit.New(t)
	ctx := context.Background()
	created, err := e.Services.Identity.EnsurePlatformAdmin(ctx)
	if err != nil || !created {
		t.Fatalf("seed: %v %v", created, err)
	}
	if again, err := e.Services.Identity.EnsurePlatformAdmin(ctx); err != nil || again {
		t.Fatalf("second seed: %v %v", again, err)
	}
	if strings.Contains(e.Logs.String(), "123456") {
		t.Fatal("the seed password reached the log")
	}

	w := setUpTOTP(t, e, "admin", "123456")
	m := me(e, w.session)
	user, _ := m.Body["user"].(map[string]any)
	if m.Status != 200 || user["username"] != "admin" || user["is_platform_admin"] != true || user["must_change_password"] != true {
		t.Fatalf("me: %d %v", m.Status, m.Body)
	}
	// Until the password changes, only the account operations work.
	expect(t, get(e, w.session, "/v1/admin/users"), 403, "password_change_required")
	expect(t, get(e, w.session, "/v1/devices"), 403, "password_change_required")

	expect(t, post(e, w.session, "/v1/me/password", map[string]string{"current_password": "wrong", "new_password": "admin-password-1"}), 400, "wrong_password")
	expect(t, post(e, w.session, "/v1/me/password", map[string]string{"current_password": "123456", "new_password": "short"}), 400, "invalid_request")
	expect(t, post(e, w.session, "/v1/me/password", map[string]string{"current_password": "123456", "new_password": "123456"}), 400, "invalid_request")
	changePassword(t, e, &w, "admin-password-1")

	if r := get(e, w.session, "/v1/admin/users"); r.Status != 200 {
		t.Fatalf("admin users: %d %v", r.Status, r.Body)
	}
	// The platform administrator has no devices, tokens or sessions.
	expect(t, get(e, w.session, "/v1/devices"), 403, "forbidden")
	expect(t, get(e, w.session, "/v1/tokens"), 403, "forbidden")
	v := dialViewer(t, e, w.session)
	if _, code := v.read(); code != 4403 {
		t.Fatalf("viewer socket closed with %d, want 4403", code)
	}

	// The old password is gone; the new one and TOTP work.
	expect(t, login(e, "admin", "123456"), 401, "invalid_credentials")
	w.signInAgain(t, e)
}

func TestAdminManagesUsers(t *testing.T) {
	e := testkit.New(t)
	admin := platformAdmin(t, e)

	r := post(e, admin.session, "/v1/admin/users", map[string]string{"username": "Alice", "password": "alice-temp-pw", "email": "alice@example.org"})
	if r.Status != http.StatusCreated || r.Body["username"] != "alice" || r.Body["must_change_password"] != true || r.Body["totp_enabled"] != false {
		t.Fatalf("create: %d %v", r.Status, r.Body)
	}
	aliceID := r.Body["id"].(string)
	expect(t, post(e, admin.session, "/v1/admin/users", map[string]string{"username": "ALICE", "password": "another-pw-1"}), 409, "username_taken")
	expect(t, post(e, admin.session, "/v1/admin/users", map[string]string{"username": "x", "password": "another-pw-1"}), 400, "invalid_request")
	expect(t, post(e, admin.session, "/v1/admin/users", map[string]string{"username": "bob", "password": "short"}), 400, "invalid_request")

	// Alice's first sign-in: TOTP setup, then the forced password change.
	alice := setUpTOTP(t, e, "alice", "alice-temp-pw")
	expect(t, get(e, alice.session, "/v1/tokens"), 403, "password_change_required")
	changePassword(t, e, &alice, "alice-own-password")
	if r := get(e, alice.session, "/v1/devices"); r.Status != 200 {
		t.Fatalf("devices: %d %v", r.Status, r.Body)
	}
	expect(t, get(e, alice.session, "/v1/admin/users"), 403, "forbidden")
	expect(t, post(e, alice.session, "/v1/admin/users", map[string]string{"username": "eve", "password": "eve-password"}), 403, "forbidden")

	// The admin's own account cannot be changed through the admin API.
	adminMe := me(e, admin.session).Body["user"].(map[string]any)
	adminID := adminMe["id"].(string)
	for _, path := range []string{"/disable", "/totp/reset"} {
		expect(t, post(e, admin.session, "/v1/admin/users/"+adminID+path, nil), 403, "forbidden")
	}
	expect(t, del(e, admin.session, "/v1/admin/users/"+adminID), 403, "forbidden")
	expect(t, post(e, admin.session, "/v1/admin/users/"+uuid.NewString()+"/disable", nil), 404, "not_found")

	// Reset password: signed out, must change again.
	if r := post(e, admin.session, "/v1/admin/users/"+aliceID+"/password", map[string]string{"password": "alice-temp-2"}); r.Status != 204 {
		t.Fatalf("reset password: %d %v", r.Status, r.Body)
	}
	expect(t, me(e, alice.session), 401, "unauthenticated")
	alice.password = "alice-temp-2"
	alice.session = alice.signInAgain(t, e)
	if u := me(e, alice.session).Body["user"].(map[string]any); u["must_change_password"] != true {
		t.Fatalf("must change after reset: %v", u)
	}
	changePassword(t, e, &alice, "alice-own-password-2")

	// Disable: no sign-in, sessions end. Enable: back.
	if r := post(e, admin.session, "/v1/admin/users/"+aliceID+"/disable", nil); r.Status != 204 {
		t.Fatalf("disable: %d %v", r.Status, r.Body)
	}
	expect(t, me(e, alice.session), 401, "unauthenticated")
	expect(t, login(e, "alice", alice.password), 401, "invalid_credentials")
	if r := post(e, admin.session, "/v1/admin/users/"+aliceID+"/enable", nil); r.Status != 204 {
		t.Fatalf("enable: %d %v", r.Status, r.Body)
	}
	alice.signInAgain(t, e)

	// Reset TOTP: the next sign-in sets it up again.
	if r := post(e, admin.session, "/v1/admin/users/"+aliceID+"/totp/reset", nil); r.Status != 204 {
		t.Fatalf("reset totp: %d %v", r.Status, r.Body)
	}
	alice = setUpTOTP(t, e, "alice", alice.password)

	list := get(e, admin.session, "/v1/admin/users")
	if list.Status != 200 {
		t.Fatalf("list: %d", list.Status)
	}

	// Delete.
	if r := del(e, admin.session, "/v1/admin/users/"+aliceID); r.Status != 204 {
		t.Fatalf("delete: %d %v", r.Status, r.Body)
	}
	expect(t, me(e, alice.session), 401, "unauthenticated")
	expect(t, login(e, "alice", alice.password), 401, "invalid_credentials")
	expect(t, del(e, admin.session, "/v1/admin/users/"+aliceID), 404, "not_found")
}

func TestRecoverPassword(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	s := e.SignIn(u)
	recoverPw := func(username, code, pw string) *testkit.Response {
		return post(e, "", "/v1/auth/recover", map[string]string{"username": username, "recovery_code": code, "new_password": pw})
	}

	expect(t, recoverPw("owner", "aaaa-bbbb-cccc-dddd", "brand-new-password"), 401, "invalid_recovery")
	expect(t, recoverPw("nobody", u.RecoveryCodes[0], "brand-new-password"), 401, "invalid_recovery")
	expect(t, recoverPw("owner", u.RecoveryCodes[0], "short"), 400, "invalid_request")
	if r := recoverPw("OWNER", u.RecoveryCodes[0], "brand-new-password"); r.Status != 204 {
		t.Fatalf("recover: %d %v", r.Status, r.Body)
	}
	// Every session ended; the old password is gone; a code works once.
	expect(t, me(e, s), 401, "unauthenticated")
	expect(t, login(e, "owner", u.Password), 401, "invalid_credentials")
	e.Clock.Advance(time.Minute)
	expect(t, recoverPw("owner", u.RecoveryCodes[0], "another-password"), 401, "invalid_recovery")
	u.Password = "brand-new-password"
	e.Clock.Advance(time.Minute)
	e.SignIn(u)
}

func TestAccessTokenLifetimeAndRevoke(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	s := e.SignIn(u)

	expect(t, post(e, s, "/v1/tokens", map[string]string{"duration": "2h"}), 400, "invalid_request")
	r := post(e, s, "/v1/tokens", map[string]string{"label": "Home Mac", "duration": "1h"})
	info, _ := r.Body["info"].(map[string]any)
	if r.Status != http.StatusCreated || info["status"] != "unused" || info["expires_at"] == nil || info["device"] != nil {
		t.Fatalf("create: %d %v", r.Status, r.Body)
	}
	token := r.Body["token"].(string)

	// One token, one Mac.
	a := newAgent(t)
	er := enroll(e, a.enrollBody(token, "Mac"))
	if er.Status != http.StatusCreated {
		t.Fatalf("enroll: %d %v", er.Status, er.Body)
	}
	id := uuid.MustParse(er.Body["device_id"].(string))
	expect(t, enroll(e, newAgent(t).enrollBody(token, "Other Mac")), 404, "token_invalid")

	list := e.Do(testkit.Request{Method: "GET", Path: "/v1/tokens", Session: s})
	var first map[string]any
	if arr, ok := list.RawArray(); ok && len(arr) == 1 {
		first = arr[0]
	}
	if first == nil || first["status"] != "active" || first["device"].(map[string]any)["name"] != "Mac" {
		t.Fatalf("list: %s", list.Raw)
	}
	if d := get(e, s, "/v1/devices/"+id.String()); d.Body["access_expires_at"] == nil {
		t.Fatalf("device: %v", d.Body)
	}

	// The agent works until the token runs out, then is dropped with 4403 and refused after.
	c := mustConnect(t, e, a, id)
	e.Clock.Advance(time.Hour + time.Second)
	if code := readUntilClose(t, c); code != 4403 {
		t.Fatalf("closed with %d, want 4403", code)
	}
	if _, code := connectAgent(t, e, a, id, true); code != 4403 {
		t.Fatalf("reconnect after expiry: %d", code)
	}

	// A token that never expires, revoked from the web: the Mac is dropped at once.
	s = e.SignIn(u) // the clock moved past the idle timeout
	r = post(e, s, "/v1/tokens", map[string]string{"duration": "never"})
	info = r.Body["info"].(map[string]any)
	if r.Status != http.StatusCreated || info["expires_at"] != nil {
		t.Fatalf("create never: %d %v", r.Status, r.Body)
	}
	a2 := newAgent(t)
	er = enroll(e, a2.enrollBody(r.Body["token"].(string), "Mac 2"))
	id2 := uuid.MustParse(er.Body["device_id"].(string))
	c2 := mustConnect(t, e, a2, id2)
	tokenID := info["id"].(string)
	if rr := del(e, s, "/v1/tokens/"+tokenID); rr.Status != 204 {
		t.Fatalf("revoke: %d %v", rr.Status, rr.Body)
	}
	if code := readUntilClose(t, c2); code != 4403 {
		t.Fatalf("closed with %d, want 4403", code)
	}
	if d := get(e, s, "/v1/devices/"+id2.String()); d.Body["status"] != "revoked" {
		t.Fatalf("device after revoke: %v", d.Body)
	}
	if rr := del(e, s, "/v1/tokens/"+tokenID); rr.Status != 204 {
		t.Fatalf("second revoke: %d", rr.Status)
	}
	expect(t, del(e, s, "/v1/tokens/"+uuid.NewString()), 404, "not_found")

	statuses := map[string]string{}
	if arr, ok := get(e, s, "/v1/tokens").RawArray(); ok {
		for _, t := range arr {
			statuses[t["id"].(string)] = t["status"].(string)
		}
	}
	if statuses[tokenID] != "revoked" || len(statuses) != 2 {
		t.Fatalf("statuses: %v", statuses)
	}
	for id, st := range statuses {
		if id != tokenID && st != "expired" {
			t.Fatalf("first token: %s", st)
		}
	}

	// Another organization cannot see or revoke the tokens.
	other := e.CreateOrgUser("Other", "stranger")
	so := e.SignIn(other)
	expect(t, del(e, so, "/v1/tokens/"+tokenID), 404, "not_found")
	if arr, ok := get(e, so, "/v1/tokens").RawArray(); !ok || len(arr) != 0 {
		t.Fatal("tokens leaked across organizations")
	}
}

func TestDeleteUserDisconnectsMacs(t *testing.T) {
	e := testkit.New(t)
	admin := platformAdmin(t, e)
	r := post(e, admin.session, "/v1/admin/users", map[string]string{"username": "bob", "password": "bob-temp-pw"}) //nolint:gosec // test credentials
	bobID := r.Body["id"].(string)
	bob := setUpTOTP(t, e, "bob", "bob-temp-pw")
	changePassword(t, e, &bob, "bob-own-password")

	tr := post(e, bob.session, "/v1/tokens", map[string]string{"duration": "never"})
	a := newAgent(t)
	er := enroll(e, a.enrollBody(tr.Body["token"].(string), "Bob's Mac"))
	id := uuid.MustParse(er.Body["device_id"].(string))
	c := mustConnect(t, e, a, id)

	if rr := del(e, admin.session, "/v1/admin/users/"+bobID); rr.Status != 204 {
		t.Fatalf("delete: %d %v", rr.Status, rr.Body)
	}
	if code := readUntilClose(t, c); code != 4403 {
		t.Fatalf("closed with %d, want 4403", code)
	}
	var n int
	if err := e.Pool.QueryRow(context.Background(), `SELECT count(*) FROM devices WHERE id = $1`, id).Scan(&n); err != nil || n != 0 {
		t.Fatalf("device rows left: %d %v", n, err)
	}
	if _, code := connectAgent(t, e, a, id, true); code != 4401 && code != 4403 {
		t.Fatalf("reconnect after delete: %d", code)
	}
}
