//go:build integration

package main

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"regexp"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

var uuidRe = regexp.MustCompile(`[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`)

func TestTokenAndDeviceCommands(t *testing.T) {
	vars := adminEnv(t, "dev")
	ctx := context.Background()

	// No organization yet.
	if rc, _, errOut := runIn(t, vars, "", "admin", "token", "create"); rc != 1 || !strings.Contains(errOut, "bootstrap") {
		t.Fatalf("token create without org: rc %d %q", rc, errOut)
	}
	if rc, _, errOut := runIn(t, vars, "a-good-password\n"+code(t)+"\n", "admin", "bootstrap", "--username", "owner",
		"--org-name", "Home", "--totp-secret", devSecret); rc != 0 {
		t.Fatalf("bootstrap: %q", errOut)
	}

	// token create: the token alone on stdout, the details on stderr.
	rc, out, errOut := runIn(t, vars, "", "admin", "token", "create", "--label", "macbook", "--ttl", "7d", "--max-uses", "2", "--require-approval")
	token := strings.TrimSpace(out)
	if rc != 0 || !regexp.MustCompile(`^rdt_[0-9A-Za-z]{43}$`).MatchString(token) {
		t.Fatalf("token create: rc %d, stdout %q, stderr %q", rc, out, errOut)
	}
	if !strings.Contains(errOut, "only time") || strings.Contains(errOut, token) {
		t.Fatalf("stderr %q", errOut)
	}
	tokenID := uuidRe.FindString(errOut)
	if tokenID == "" {
		t.Fatalf("no token ID in %q", errOut)
	}

	// token list never shows the token or its hash.
	rc, out, _ = runIn(t, vars, "", "admin", "token", "list")
	if rc != 0 || !strings.Contains(out, tokenID) || !strings.Contains(out, "macbook") || !strings.Contains(out, "0/2") ||
		strings.Contains(out, token) || strings.Contains(strings.ToLower(out), "hash") {
		t.Fatalf("token list: rc %d\n%s", rc, out)
	}

	for _, bad := range [][]string{
		{"--ttl", "soon"}, {"--ttl", "-5m"}, {"--ttl", "0d"}, {"--max-uses", "0"},
	} {
		if rc, _, _ := runIn(t, vars, "", append([]string{"admin", "token", "create"}, bad...)...); rc != 1 {
			t.Errorf("token create %v: rc %d, want 1", bad, rc)
		}
	}
	if rc, out, _ := runIn(t, vars, "", "admin", "token", "create", "--ttl", "never"); rc != 0 || !strings.HasPrefix(out, "rdt_") {
		t.Fatalf("ttl never: rc %d %q", rc, out)
	}

	// An agent enrolls with the token (the REST path is covered elsewhere; here the service is enough).
	pool, err := db.Open(ctx, vars["RDESK_DATABASE_URL"], 2)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	cfg, err := config.Load(func(k string) (string, bool) { v, ok := vars[k]; return v, ok })
	if err != nil {
		t.Fatal(err)
	}
	svcs, err := app.NewServices(pool, clock.Real{}, cfg.DataKeyBytes, app.DefaultServicesConfig(cfg), nil)
	if err != nil {
		t.Fatal(err)
	}
	k, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	spki, _ := x509.MarshalPKIXPublicKey(&k.PublicKey)
	res, err := svcs.Devices.Enroll(ctx, devicessvc.EnrollInput{
		Token: token, PublicKey: spki, KeyAlg: "ecdsa-p256", DeviceName: "Test Mac", Platform: "macos",
		OSVersion: "26.4.1", AgentVersion: "0.1.0",
	}, devicessvc.RequestMeta{})
	if err != nil || res.Status != devicessvc.StatusPending {
		t.Fatalf("enroll: %+v %v", res, err)
	}
	id := res.DeviceID.String()

	rc, out, _ = runIn(t, vars, "", "admin", "device", "list")
	if rc != 0 || !strings.Contains(out, id) || !strings.Contains(out, "Test Mac") || !strings.Contains(out, "pending") {
		t.Fatalf("device list: rc %d\n%s", rc, out)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "device", "approve", uuid.NewString()); rc != 1 || !strings.Contains(errOut, "not_found") {
		t.Fatalf("approve unknown: rc %d %q", rc, errOut)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "device", "approve", "nope"); rc != 1 || !strings.Contains(errOut, "not a UUID") {
		t.Fatalf("approve bad id: rc %d %q", rc, errOut)
	}
	if rc, out, errOut := runIn(t, vars, "", "admin", "device", "approve", id); rc != 0 || !strings.Contains(out, "approved") {
		t.Fatalf("approve: rc %d %q %q", rc, out, errOut)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "device", "approve", id); rc != 1 || !strings.Contains(errOut, "device_not_pending") {
		t.Fatalf("second approve: rc %d %q", rc, errOut)
	}
	if rc, out, errOut := runIn(t, vars, "", "admin", "device", "rename", id, "Work Mac"); rc != 0 || !strings.Contains(out, "Work Mac") {
		t.Fatalf("rename: rc %d %q %q", rc, out, errOut)
	}
	if rc, out, errOut := runIn(t, vars, "", "admin", "device", "revoke", id); rc != 0 || !strings.Contains(out, "revoked") {
		t.Fatalf("revoke: rc %d %q %q", rc, out, errOut)
	}
	rc, out, _ = runIn(t, vars, "", "admin", "device", "list")
	if rc != 0 || !strings.Contains(out, "Work Mac") || !strings.Contains(out, "revoked") {
		t.Fatalf("device list after revoke: %s", out)
	}

	if rc, out, errOut := runIn(t, vars, "", "admin", "token", "revoke", tokenID); rc != 0 || !strings.Contains(out, "revoked") {
		t.Fatalf("token revoke: rc %d %q %q", rc, out, errOut)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "token", "revoke", tokenID); rc != 0 || errOut != "" {
		t.Fatalf("second token revoke (idempotent): rc %d %q", rc, errOut)
	}

	// A second organization: commands must be told which one.
	if _, err := svcs.Tenancy.CreateOrg(ctx, "Other"); err != nil {
		t.Fatal(err)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "device", "list"); rc != 1 || !strings.Contains(errOut, "--org") {
		t.Fatalf("two orgs, no --org: rc %d %q", rc, errOut)
	}
	// --org also takes the username of the account that owns the organization.
	if rc, out, errOut := runIn(t, vars, "", "admin", "device", "list", "--org", "owner"); rc != 0 || !strings.Contains(out, "NAME") {
		t.Fatalf("--org owner: rc %d %q %q", rc, out, errOut)
	}
	if rc, _, errOut := runIn(t, vars, "", "admin", "device", "list", "--org", "nobody"); rc != 1 || !strings.Contains(errOut, "nobody") {
		t.Fatalf("--org nobody: rc %d %q", rc, errOut)
	}
}
