//go:build integration

package integration_test

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/testkit"
)

// agent is a fake Mac: a P-256 key and the requests it sends.
type agent struct {
	key  *ecdsa.PrivateKey
	spki []byte
}

func newAgent(t testing.TB) *agent {
	t.Helper()
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKIXPublicKey(&k.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	return &agent{key: k, spki: der}
}

func (a *agent) sign(t testing.TB, nonce []byte, id uuid.UUID) []byte {
	t.Helper()
	sum := sha256.Sum256(devicessvc.SignedMessage(nonce, id))
	sig, err := ecdsa.SignASN1(rand.Reader, a.key, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	return sig
}

func (a *agent) enrollBody(token, name string) map[string]any {
	return map[string]any{
		"token": token, "public_key": base64.StdEncoding.EncodeToString(a.spki), "key_alg": "ecdsa-p256",
		"device_name": name, "platform": "macos", "os_version": "26.4.1", "agent_version": "0.1.0 (1)",
	}
}

func (a *agent) input(token, name string) devicessvc.EnrollInput {
	return devicessvc.EnrollInput{
		Token: token, PublicKey: a.spki, KeyAlg: "ecdsa-p256", DeviceName: name, Platform: "macos",
		OSVersion: "26.4.1", AgentVersion: "0.1.0 (1)",
	}
}

func enroll(e *testkit.Env, body map[string]any) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: "/v1/agent/enroll", Body: body})
}

func preview(e *testkit.Env, token string) *testkit.Response {
	return e.Do(testkit.Request{Method: "POST", Path: "/v1/agent/enroll/preview", Body: map[string]string{"token": token}})
}

type tokenOpts struct {
	ttl      *time.Duration
	maxUses  int
	approval bool
}

func hours(n int) *time.Duration { d := time.Duration(n) * time.Hour; return &d }

func newToken(t testing.TB, e *testkit.Env, u testkit.User, o tokenOpts) (string, devicessvc.EnrollmentToken) {
	t.Helper()
	if o.maxUses == 0 {
		o.maxUses = 1
	}
	tok, row, err := e.Services.Devices.CreateToken(context.Background(), devicessvc.CreateTokenParams{
		OrgID: u.OrgID, CreatedBy: u.ID, Label: "test", TTL: o.ttl, MaxUses: o.maxUses, RequireApproval: o.approval,
	}, devicessvc.CLIActor())
	if err != nil {
		t.Fatal(err)
	}
	return tok, row
}

func enrolled(t testing.TB, e *testkit.Env, u testkit.User, name string) (*agent, uuid.UUID) {
	t.Helper()
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	a := newAgent(t)
	res := enroll(e, a.enrollBody(tok, name))
	if res.Status != http.StatusCreated {
		t.Fatalf("enroll: %d %v", res.Status, res.Body)
	}
	return a, uuid.MustParse(res.Body["device_id"].(string))
}

func TestEnrollmentFlow(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "Owner")
	tok, row := newToken(t, e, u, tokenOpts{ttl: hours(1), maxUses: 2})

	if !strings.HasPrefix(tok, "rdt_") || len(tok) != 47 {
		t.Fatalf("token %q has the wrong shape", tok)
	}

	// Preview names the organization and the account, and uses nothing up.
	for range 3 {
		p := preview(e, tok)
		expect(t, p, 200, "")
		if p.Body["org_name"] != "Home" || p.Body["account_masked"] != "o***r" || p.Body["expires_at"] == nil {
			t.Fatalf("preview %v", p.Body)
		}
	}
	if ts, _ := e.Services.Devices.ListTokens(context.Background(), u.OrgID); len(ts) != 1 || ts[0].UsedCount != 0 {
		t.Fatalf("preview used the token: %+v", ts)
	}
	if strings.Contains(fmt.Sprint(preview(e, tok).Body), "rdt_") {
		t.Fatal("preview echoes the token")
	}

	a := newAgent(t)
	res := enroll(e, a.enrollBody(tok, "  Thinh's\tMacBook\n"))
	expect(t, res, 201, "")
	if res.Body["status"] != "active" {
		t.Fatalf("enroll %v", res.Body)
	}
	id := uuid.MustParse(res.Body["device_id"].(string))

	d, err := e.Services.Devices.GetDevice(context.Background(), u.OrgID, id)
	if err != nil || d.Name != "Thinh's MacBook" || d.Status != devicessvc.StatusActive || d.Platform != "macos" {
		t.Fatalf("device %+v, err %v", d, err)
	}
	if ts, _ := e.Services.Devices.ListTokens(context.Background(), u.OrgID); ts[0].UsedCount != 1 || ts[0].ID != row.ID {
		t.Fatalf("used_count %+v", ts[0])
	}

	// The same key cannot enroll twice, and a failed enrollment does not use the token up.
	expect(t, enroll(e, a.enrollBody(tok, "again")), 400, "invalid_request")
	if ts, _ := e.Services.Devices.ListTokens(context.Background(), u.OrgID); ts[0].UsedCount != 1 {
		t.Fatalf("a rejected key used the token: %+v", ts[0])
	}
	expect(t, enroll(e, newAgent(t).enrollBody(tok, "second")), 201, "")
	expect(t, enroll(e, newAgent(t).enrollBody(tok, "third")), 404, "token_invalid")
	expect(t, preview(e, tok), 404, "token_invalid")

	acts := auditActions(t, e, u)
	for action, want := range map[string]int{
		auditsvc.ActionTokenCreated: 1, auditsvc.ActionTokenUsed: 2, auditsvc.ActionDeviceEnrolled: 2, auditsvc.ActionTokenRejected: 2,
	} {
		if acts[action] != want {
			t.Errorf("audit %s = %d, want %d (all: %v)", action, acts[action], want, acts)
		}
	}

	// Neither the audit log nor the server log ever holds a whole token.
	rows, _ := e.Services.Audit.List(context.Background(), u.OrgID, 100)
	for _, r := range rows {
		if strings.Contains(string(r.Metadata), tok) {
			t.Fatalf("audit %s holds the token: %s", r.Action, r.Metadata)
		}
	}
	if strings.Contains(e.Logs.String(), tok) {
		t.Fatal("the server log holds the token")
	}
}

func TestTokenRefusals(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")

	short, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	revoked, revokedRow := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	used, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	forever, _ := newToken(t, e, u, tokenOpts{})
	if err := e.Services.Devices.RevokeToken(context.Background(), u.OrgID, revokedRow.ID, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	expect(t, enroll(e, newAgent(t).enrollBody(used, "a")), 201, "")

	for name, tok := range map[string]string{
		"revoked":    revoked,
		"used up":    used,
		"unknown":    "rdt_" + strings.Repeat("z", 43),
		"wrong hash": strings.ToUpper(short),
	} {
		expect(t, preview(e, tok), 404, "token_invalid")
		res := enroll(e, newAgent(t).enrollBody(tok, name))
		expect(t, res, 404, "token_invalid")
		if res.Body["detail"] != "The enrollment token is not valid." {
			t.Errorf("%s: the answer tells why: %v", name, res.Body)
		}
	}
	expect(t, preview(e, "short"), 400, "invalid_request")
	expect(t, enroll(e, newAgent(t).enrollBody(strings.Repeat("x", 300), "a")), 400, "invalid_request")

	// Expiry: valid up to the second before, refused at the deadline.
	e.Clock.Advance(59*time.Minute + 59*time.Second)
	expect(t, preview(e, short), 200, "")
	e.Clock.Advance(time.Second)
	expect(t, preview(e, short), 404, "token_invalid")
	expect(t, enroll(e, newAgent(t).enrollBody(short, "late")), 404, "token_invalid")
	// A token without expiry outlives it.
	expect(t, enroll(e, newAgent(t).enrollBody(forever, "ok")), 201, "")
	if p := preview(e, forever); p.Status != 404 { // used up now, but never because of the clock
		t.Fatalf("%d", p.Status)
	}

	reasons := map[string]int{}
	rows, _ := e.Services.Audit.List(context.Background(), u.OrgID, 100)
	for _, r := range rows {
		if r.Action == auditsvc.ActionTokenRejected {
			for _, k := range []string{"revoked", "exhausted", "expired"} {
				if strings.Contains(string(r.Metadata), `"`+k+`"`) {
					reasons[k]++
				}
			}
		}
	}
	for _, k := range []string{"revoked", "exhausted", "expired"} {
		if reasons[k] == 0 {
			t.Errorf("no token.rejected with reason %s: %v", k, reasons)
		}
	}
}

func TestEnrollValidation(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1), maxUses: 20})

	good := newAgent(t)
	k384, _ := ecdsa.GenerateKey(elliptic.P384(), rand.Reader)
	der384, _ := x509.MarshalPKIXPublicKey(&k384.PublicKey)
	b := func(p []byte) string { return base64.StdEncoding.EncodeToString(p) }

	mutate := func(f func(m map[string]any)) map[string]any {
		m := good.enrollBody(tok, "Mac")
		f(m)
		return m
	}
	for name, body := range map[string]map[string]any{
		"garbage key":     mutate(func(m map[string]any) { m["public_key"] = b([]byte("not a key")) }),
		"P-384 key":       mutate(func(m map[string]any) { m["public_key"] = b(der384) }),
		"truncated key":   mutate(func(m map[string]any) { m["public_key"] = b(good.spki[:len(good.spki)-2]) }),
		"trailing bytes":  mutate(func(m map[string]any) { m["public_key"] = b(append(append([]byte(nil), good.spki...), 0)) }),
		"empty key":       mutate(func(m map[string]any) { m["public_key"] = "" }),
		"not base64":      mutate(func(m map[string]any) { m["public_key"] = "***" }),
		"other algorithm": mutate(func(m map[string]any) { m["key_alg"] = "ed25519" }),
		"other platform":  mutate(func(m map[string]any) { m["platform"] = "windows" }),
		"empty name":      mutate(func(m map[string]any) { m["device_name"] = " \t\x00" }),
	} {
		res := enroll(e, body)
		if res.Status != 400 {
			t.Errorf("%s: got %d %v, want 400", name, res.Status, res.Body)
		}
	}
	if ts, _ := e.Services.Devices.ListTokens(context.Background(), u.OrgID); ts[0].UsedCount != 0 {
		t.Fatalf("a refused request used the token: %+v", ts[0])
	}

	// A long name is cut to 64 characters; control characters are dropped.
	res := enroll(e, good.enrollBody(tok, strings.Repeat("ê", 80)+"\x00"))
	expect(t, res, 201, "")
	d, _ := e.Services.Devices.GetDevice(context.Background(), u.OrgID, uuid.MustParse(res.Body["device_id"].(string)))
	if d.Name != strings.Repeat("ê", 64) {
		t.Fatalf("name %q", d.Name)
	}
}

func TestEnrollRequireApproval(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1), approval: true})
	a := newAgent(t)
	res := enroll(e, a.enrollBody(tok, "Mac"))
	expect(t, res, 201, "")
	if res.Body["status"] != "pending" {
		t.Fatalf("%v", res.Body)
	}
	id := uuid.MustParse(res.Body["device_id"].(string))

	if _, err := authenticate(e, a, id); !errors.Is(err, devicessvc.ErrDevicePending) {
		t.Fatalf("pending device authenticated: %v", err)
	}
	ctx := context.Background()
	if _, err := e.Services.Devices.Approve(ctx, u.OrgID, id, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	if _, err := authenticate(e, a, id); err != nil {
		t.Fatalf("approved device refused: %v", err)
	}
	// Only a pending device can be approved.
	_, err := e.Services.Devices.Approve(ctx, u.OrgID, id, devicessvc.CLIActor())
	if ae, ok := apperr.As(err); !ok || ae.Code != "device_not_pending" {
		t.Fatalf("second approve: %v", err)
	}
}

// authenticate runs the whole challenge-response for a.
func authenticate(e *testkit.Env, a *agent, id uuid.UUID) (devicessvc.Authenticated, error) {
	ch, err := e.Services.Devices.IssueChallenge(context.Background(), id)
	if err != nil {
		return devicessvc.Authenticated{}, err
	}
	return e.Services.Devices.Verify(context.Background(), id, ch.Nonce, a.sign(e.T, ch.Nonce, id))
}

func TestDeviceAuthentication(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	svc, ctx := e.Services.Devices, context.Background()
	a, id := enrolled(t, e, u, "Mac")
	b, otherID := enrolled(t, e, u, "Other Mac")

	got, err := authenticate(e, a, id)
	if err != nil || got.Device.ID != id || got.Device.OrgID != u.OrgID {
		t.Fatalf("valid answer refused: %+v %v", got, err)
	}

	denied := func(name string, err error) {
		t.Helper()
		if !errors.Is(err, devicessvc.ErrAuthFailed) {
			t.Errorf("%s: got %v, want ErrAuthFailed", name, err)
		}
	}

	ch, _ := svc.IssueChallenge(ctx, id)
	sig := a.sign(t, ch.Nonce, id)
	_, err = svc.Verify(ctx, id, ch.Nonce, sig)
	if err != nil {
		t.Fatal(err)
	}
	_, err = svc.Verify(ctx, id, ch.Nonce, sig)
	denied("nonce reused", err)

	ch, _ = svc.IssueChallenge(ctx, id)
	sig = a.sign(t, ch.Nonce, id)
	e.Clock.Advance(31 * time.Second)
	_, err = svc.Verify(ctx, id, ch.Nonce, sig)
	denied("nonce expired", err)

	ch, _ = svc.IssueChallenge(ctx, id)
	bad := a.sign(t, ch.Nonce, id)
	bad[len(bad)-1] ^= 1
	_, err = svc.Verify(ctx, id, ch.Nonce, bad)
	denied("flipped signature", err)
	_, err = svc.Verify(ctx, id, ch.Nonce, a.sign(t, ch.Nonce, id))
	denied("a wrong attempt spends the nonce", err)

	ch, _ = svc.IssueChallenge(ctx, id)
	_, err = svc.Verify(ctx, id, ch.Nonce, b.sign(t, ch.Nonce, id))
	denied("signed with another device's key", err)

	ch, _ = svc.IssueChallenge(ctx, id)
	_, err = svc.Verify(ctx, otherID, ch.Nonce, b.sign(t, ch.Nonce, otherID))
	denied("nonce issued for another device", err)

	ch, _ = svc.IssueChallenge(ctx, id)
	_, err = svc.Verify(ctx, id, ch.Nonce, a.sign(t, []byte("a different nonce, 32 bytes long"), id))
	denied("signed another nonce", err)

	_, err = svc.Verify(ctx, id, []byte("never issued"), []byte("x"))
	denied("unknown nonce", err)

	unknown := uuid.Must(uuid.NewV7())
	ch, _ = svc.IssueChallenge(ctx, unknown)
	_, err = svc.Verify(ctx, unknown, ch.Nonce, a.sign(t, ch.Nonce, unknown))
	denied("unknown device", err)
}

func TestRevokedDeviceCannotAuthenticate(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	svc, ctx := e.Services.Devices, context.Background()
	a, id := enrolled(t, e, u, "Mac")
	if _, err := authenticate(e, a, id); err != nil {
		t.Fatal(err)
	}

	sub := e.Services.Bus.Subscribe(devicessvc.TopicDeviceRevoked, 4)
	defer sub.Close()
	d, err := svc.Revoke(ctx, u.OrgID, id, devicessvc.CLIActor())
	if err != nil || d.Status != devicessvc.StatusRevoked || d.RevokedAt == nil {
		t.Fatalf("revoke: %+v %v", d, err)
	}
	select {
	case ev := <-sub.C():
		if p, ok := ev.Payload.(devicessvc.RevokedEvent); !ok || p.DeviceID != id || p.OrgID != u.OrgID {
			t.Fatalf("event %+v", ev)
		}
	case <-time.After(time.Second):
		t.Fatal("no device.revoked event")
	}

	// The key holder is told "revoked"; anyone else gets the plain failure.
	if _, err := authenticate(e, a, id); !errors.Is(err, devicessvc.ErrDeviceRevoked) {
		t.Fatalf("revoked device: %v", err)
	}
	ch, _ := svc.IssueChallenge(ctx, id)
	if _, err := svc.Verify(ctx, id, ch.Nonce, newAgent(t).sign(t, ch.Nonce, id)); !errors.Is(err, devicessvc.ErrAuthFailed) {
		t.Fatalf("a stranger learns the device is revoked: %v", err)
	}

	// Revoking again succeeds and republishes the event (the CLI is another process than the gateway).
	if _, err := svc.Revoke(ctx, u.OrgID, id, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	select {
	case <-sub.C():
	case <-time.After(time.Second):
		t.Fatal("no event after the repeated revoke")
	}
	if n := auditActions(t, e, u)[auditsvc.ActionDeviceRevoked]; n != 1 {
		t.Fatalf("%d revoke audit entries, want 1", n)
	}

	// The key is spent: the same public key cannot enroll again.
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	expect(t, enroll(e, a.enrollBody(tok, "again")), 400, "invalid_request")
}

// parallel runs n copies of fn at once and waits.
func parallel(n int, fn func(i int)) {
	var ready, done sync.WaitGroup
	start := make(chan struct{})
	ready.Add(n)
	done.Add(n)
	for i := range n {
		go func() {
			defer done.Done()
			ready.Done()
			<-start
			fn(i)
		}()
	}
	ready.Wait()
	close(start)
	done.Wait()
}

// The tests below contain "Concurrent": go test -count=100 -run Concurrent ./test/integration

func enrollConcurrently(t *testing.T, maxUses, requests int) {
	t.Helper()
	e := testkit.New(t, "RDESK_ENROLL_RATE=10000/1s")
	u := e.CreateOrgUser("Home", "owner")
	tok, row := newToken(t, e, u, tokenOpts{ttl: hours(1), maxUses: maxUses})

	agents := make([]*agent, requests)
	for i := range agents {
		agents[i] = newAgent(t)
	}
	results := make([]error, requests)
	parallel(requests, func(i int) {
		_, results[i] = e.Services.Devices.Enroll(context.Background(), agents[i].input(tok, fmt.Sprintf("Mac %d", i)), devicessvc.RequestMeta{})
	})

	var ok, invalid int
	for _, err := range results {
		switch {
		case err == nil:
			ok++
		case errors.Is(err, devicessvc.ErrTokenInvalid):
			invalid++
		default:
			t.Errorf("unexpected error: %v", err)
		}
	}
	if ok != maxUses || invalid != requests-maxUses {
		t.Fatalf("%d succeeded and %d were refused, want %d and %d", ok, invalid, maxUses, requests-maxUses)
	}
	ds, _ := e.Services.Devices.ListDevices(context.Background(), u.OrgID)
	ts, _ := e.Services.Devices.ListTokens(context.Background(), u.OrgID)
	if len(ds) != maxUses || ts[0].UsedCount != maxUses || ts[0].ID != row.ID {
		t.Fatalf("%d devices, used_count %d, want %d", len(ds), ts[0].UsedCount, maxUses)
	}
}

func TestEnrollConcurrentSingleUse(t *testing.T) { enrollConcurrently(t, 1, 16) }

func TestEnrollConcurrentThreeUses(t *testing.T) { enrollConcurrently(t, 3, 12) }

func TestEnrollConcurrentOverHTTP(t *testing.T) {
	e := testkit.New(t, "RDESK_ENROLL_RATE=10000/1s")
	u := e.CreateOrgUser("Home", "owner")
	tok, _ := newToken(t, e, u, tokenOpts{ttl: hours(1)})
	const n = 10
	codes := make([]int, n)
	agents := make([]*agent, n)
	for i := range agents {
		agents[i] = newAgent(t)
	}
	parallel(n, func(i int) { codes[i] = enroll(e, agents[i].enrollBody(tok, "Mac")).Status })
	var created, refused int
	for _, c := range codes {
		switch c {
		case 201:
			created++
		case 404:
			refused++
		}
	}
	if created != 1 || refused != n-1 {
		t.Fatalf("statuses %v", codes)
	}
}

func TestEnrollmentIsRateLimitedPerIP(t *testing.T) {
	e := testkit.New(t, "RDESK_ENROLL_RATE=5/1m")
	for i := range 5 {
		if r := preview(e, "rdt_"+strings.Repeat("a", 43)); r.Status != 404 {
			t.Fatalf("request %d: %d", i, r.Status)
		}
	}
	r := enroll(e, newAgent(t).enrollBody("rdt_"+strings.Repeat("a", 43), "Mac"))
	expect(t, r, 429, "rate_limited")
	if r.Header.Get("Retry-After") == "" {
		t.Fatal("no Retry-After")
	}
	expect(t, preview(e, "rdt_"+strings.Repeat("a", 43)), 429, "rate_limited")
	e.Clock.Advance(time.Minute)
	expect(t, preview(e, "rdt_"+strings.Repeat("a", 43)), 404, "token_invalid")
}

func TestDevicesREST(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	_, id := enrolled(t, e, u, "Mac")
	session := e.SignIn(u)

	list := e.Do(testkit.Request{Method: "GET", Path: "/v1/devices", Session: session})
	if list.Status != 200 {
		t.Fatalf("%d", list.Status)
	}
	// testkit decodes objects only; read the array by hand.
	one := e.Do(testkit.Request{Method: "GET", Path: "/v1/devices/" + id.String(), Session: session})
	expect(t, one, 200, "")
	if one.Body["name"] != "Mac" || one.Body["status"] != "active" || one.Body["platform"] != "macos" ||
		one.Body["active_session"] != nil || one.Body["presence"] == nil {
		t.Fatalf("device %v", one.Body)
	}
	for _, secret := range []string{"public_key", "token", "key_alg"} {
		if _, ok := one.Body[secret]; ok {
			t.Errorf("device exposes %s", secret)
		}
	}

	renamed := e.Do(testkit.Request{Method: "PATCH", Path: "/v1/devices/" + id.String(), Session: session, Body: map[string]string{"name": "Work Mac"}})
	expect(t, renamed, 200, "")
	if renamed.Body["name"] != "Work Mac" {
		t.Fatalf("%v", renamed.Body)
	}
	expect(t, e.Do(testkit.Request{Method: "PATCH", Path: "/v1/devices/" + id.String(), Session: session, Body: map[string]string{"name": "\x00 "}}), 400, "invalid_request")
	expect(t, e.Do(testkit.Request{Method: "PATCH", Path: "/v1/devices/" + id.String(), Session: session, Body: map[string]string{"name": "x"}, NoCSRF: true}), 403, "origin_rejected")
	expect(t, e.Do(testkit.Request{Method: "GET", Path: "/v1/devices/" + uuid.NewString(), Session: session}), 404, "not_found")

	expect(t, e.Do(testkit.Request{Method: "GET", Path: "/v1/devices"}), 401, "unauthenticated")
	expect(t, e.Do(testkit.Request{Method: "GET", Path: "/v1/devices/" + id.String()}), 401, "unauthenticated")
}

func TestDevicesAreIsolatedBetweenOrganizations(t *testing.T) {
	e := testkit.New(t)
	alice := e.CreateOrgUser("Alice Org", "alice")
	bob := e.CreateOrgUser("Bob Org", "bob")
	_, id := enrolled(t, e, alice, "Alice Mac")
	tok, tokRow := newToken(t, e, alice, tokenOpts{ttl: hours(1)})
	_ = tok

	svc := e.Services.Devices
	owner, stranger := testkit.AsUser(alice, alice.OrgID), testkit.AsUser(bob, bob.OrgID)
	orgOf := func(ctx context.Context) uuid.UUID {
		if ctx == owner {
			return alice.OrgID
		}
		return bob.OrgID
	}
	testkit.AssertCrossTenantDenied(t, owner, stranger, func(ctx context.Context) error {
		_, err := svc.GetDevice(ctx, orgOf(ctx), id)
		return err
	})
	testkit.AssertCrossTenantDenied(t, owner, stranger, func(ctx context.Context) error {
		_, err := svc.Rename(ctx, orgOf(ctx), id, "renamed", devicessvc.CLIActor())
		return err
	})
	testkit.AssertCrossTenantDenied(t, owner, stranger, func(ctx context.Context) error {
		err := svc.RevokeToken(ctx, orgOf(ctx), tokRow.ID, devicessvc.CLIActor())
		return err
	})
	// Revoke last: it is final for the owner. Approve answers conflict for the owner (not pending)
	// and not_found for the stranger, so check it by hand.
	if _, err := svc.Approve(context.Background(), bob.OrgID, id, devicessvc.CLIActor()); !apperr.IsKind(err, apperr.KindNotFound) {
		t.Fatalf("stranger approve: %v", err)
	}
	if _, err := svc.Revoke(context.Background(), bob.OrgID, id, devicessvc.CLIActor()); !apperr.IsKind(err, apperr.KindNotFound) {
		t.Fatalf("stranger revoke: %v", err)
	}
	if d, _ := svc.GetDevice(context.Background(), alice.OrgID, id); d.Status != devicessvc.StatusActive || d.Name != "renamed" {
		t.Fatalf("the stranger changed the device: %+v", d)
	}
	if ds, _ := svc.ListDevices(context.Background(), bob.OrgID); len(ds) != 0 {
		t.Fatalf("bob lists %d devices", len(ds))
	}
	if ts, _ := svc.ListTokens(context.Background(), bob.OrgID); len(ts) != 0 {
		t.Fatalf("bob lists %d tokens", len(ts))
	}

	// Over REST.
	bobSession := e.SignIn(bob)
	expect(t, e.Do(testkit.Request{Method: "GET", Path: "/v1/devices/" + id.String(), Session: bobSession}), 404, "not_found")
	expect(t, e.Do(testkit.Request{Method: "PATCH", Path: "/v1/devices/" + id.String(), Session: bobSession, Body: map[string]string{"name": "mine now"}}), 404, "not_found")

	// A device enrolled with Alice's token belongs to Alice, whoever sends the request.
	_, id2 := enrolled(t, e, alice, "Second")
	if d, err := svc.GetDevice(context.Background(), alice.OrgID, id2); err != nil || d.OrgID != alice.OrgID {
		t.Fatalf("%+v %v", d, err)
	}

	// Revoke by the owner works.
	if _, err := svc.Revoke(owner, alice.OrgID, id, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
}

func TestTokenManagement(t *testing.T) {
	e := testkit.New(t)
	u := e.CreateOrgUser("Home", "owner")
	svc, ctx := e.Services.Devices, context.Background()

	for name, p := range map[string]devicessvc.CreateTokenParams{
		"zero uses":     {OrgID: u.OrgID, MaxUses: 0},
		"too many uses": {OrgID: u.OrgID, MaxUses: 100000},
		"negative ttl":  {OrgID: u.OrgID, MaxUses: 1, TTL: func() *time.Duration { d := -time.Hour; return &d }()},
	} {
		if _, _, err := svc.CreateToken(ctx, p, devicessvc.CLIActor()); !apperr.IsKind(err, apperr.KindInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}

	_, row := newToken(t, e, u, tokenOpts{ttl: hours(2), maxUses: 5, approval: true})
	ts, err := svc.ListTokens(ctx, u.OrgID)
	if err != nil || len(ts) != 1 {
		t.Fatalf("%v %v", ts, err)
	}
	got := ts[0]
	if got.ID != row.ID || got.MaxUses == nil || *got.MaxUses != 5 || !got.RequireApproval || got.ExpiresAt == nil ||
		!got.ExpiresAt.Equal(testkit.Start.Add(2*time.Hour)) || got.Label != "test" {
		t.Fatalf("%+v", got)
	}

	if err := svc.RevokeToken(ctx, u.OrgID, row.ID, devicessvc.CLIActor()); err != nil {
		t.Fatal(err)
	}
	// Revoking again succeeds (ADR-0016: it repeats the device revocation); an unknown token is not_found.
	if err := svc.RevokeToken(ctx, u.OrgID, row.ID, devicessvc.CLIActor()); err != nil {
		t.Fatalf("second revoke: %v", err)
	}
	if err := svc.RevokeToken(ctx, u.OrgID, uuid.New(), devicessvc.CLIActor()); !apperr.IsKind(err, apperr.KindNotFound) {
		t.Fatalf("unknown token: %v", err)
	}
	// The database holds the hash only.
	var stored int
	if err := e.Pool.QueryRow(ctx, `SELECT count(*) FROM enrollment_tokens WHERE token_hash IS NULL OR length(token_hash) <> 32`).Scan(&stored); err != nil || stored != 0 {
		t.Fatalf("%d rows without a SHA-256 hash, err %v", stored, err)
	}
}
