//go:build integration

package main

import (
	"context"
	"encoding/base64"
	"strings"
	"testing"
	"time"

	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db/dbtest"
)

const devSecret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" //nolint:gosec // well-known example TOTP secret

func adminEnv(t *testing.T, mode string) map[string]string {
	t.Helper()
	pool := dbtest.NewPool(t)
	url := "https://rdesk.example.com"
	if mode == "dev" {
		url = "http://localhost:8080"
	}
	return map[string]string{
		"RDESK_ENV":          mode,
		"RDESK_PUBLIC_URL":   url,
		"RDESK_DATABASE_URL": pool.Config().ConnString(),
		"RDESK_DATA_KEY":     base64.StdEncoding.EncodeToString(make([]byte, 32)),
	}
}

func runIn(t *testing.T, vars map[string]string, stdin string, args ...string) (int, string, string) {
	t.Helper()
	var out, errOut strings.Builder
	e := &env{
		stdin: strings.NewReader(stdin), stdout: &out, stderr: &errOut,
		lookup: func(k string) (string, bool) { v, ok := vars[k]; return v, ok },
	}
	code := run(context.Background(), e, args)
	return code, out.String(), errOut.String()
}

func code(t *testing.T) string {
	t.Helper()
	s, err := identitysvc.ParseTOTPSecret(devSecret)
	if err != nil {
		t.Fatal(err)
	}
	return identitysvc.TOTPCode(s, time.Now())
}

func TestBootstrapAndUserCommands(t *testing.T) {
	env := adminEnv(t, "dev")
	bootstrap := []string{"admin", "bootstrap", "--email", "owner@example.com", "--org-name", "Home", "--totp-secret", devSecret}

	// A wrong code three times: nothing is saved.
	rc, _, errOut := runIn(t, env, "a-good-password\n000000\n000000\n000000\n", bootstrap...)
	if rc != 1 || !strings.Contains(errOut, "nothing was saved") {
		t.Fatalf("rc %d, stderr %q", rc, errOut)
	}

	rc, out, errOut := runIn(t, env, "a-good-password\n"+code(t)+"\n", bootstrap...)
	if rc != 0 {
		t.Fatalf("bootstrap: rc %d, stderr %q", rc, errOut)
	}
	for _, want := range []string{"otpauth://totp/RDesk:owner@example.com?", "secret=" + devSecret, "█", "Created organization Home"} {
		if !strings.Contains(out, want) {
			t.Errorf("output lacks %q", want)
		}
	}
	codes := 0
	for _, line := range strings.Split(out, "\n") {
		if l := strings.TrimSpace(line); len(l) == 19 && strings.Count(l, "-") == 3 {
			codes++
		}
	}
	if codes != identitysvc.RecoveryCodeCount {
		t.Errorf("printed %d recovery codes", codes)
	}

	if rc, _, errOut := runIn(t, env, "", bootstrap...); rc != 1 || !strings.Contains(errOut, "already exists") {
		t.Fatalf("second bootstrap: rc %d %q", rc, errOut)
	}
	if rc, _, errOut := runIn(t, env, "short\n", "admin", "user", "reset-password", "--email", "owner@example.com"); rc != 1 || !strings.Contains(errOut, "at least 8") {
		t.Fatalf("short password: rc %d %q", rc, errOut)
	}
	if rc, out, errOut := runIn(t, env, "another-password\n", "admin", "user", "reset-password", "--email", "owner@example.com"); rc != 0 || !strings.Contains(out, "reset") {
		t.Fatalf("reset-password: rc %d %q", rc, errOut)
	}
	if rc, out, errOut := runIn(t, env, "", "admin", "user", "sessions", "revoke-all", "--email", "owner@example.com"); rc != 0 || !strings.Contains(out, "Revoked 0 session(s)") {
		t.Fatalf("revoke-all: rc %d %q %q", rc, out, errOut)
	}
	if rc, out, errOut := runIn(t, env, code(t)+"\n", "admin", "user", "reset-totp", "--email", "owner@example.com", "--totp-secret", devSecret); rc != 0 || !strings.Contains(out, "TOTP of owner@example.com replaced") {
		t.Fatalf("reset-totp: rc %d %q", rc, errOut)
	}
	if rc, _, errOut := runIn(t, env, "", "admin", "user", "sessions", "revoke-all", "--email", "nobody@example.com"); rc != 1 || !strings.Contains(errOut, "No user") {
		t.Fatalf("unknown user: rc %d %q", rc, errOut)
	}
}

func TestFixedTOTPSecretOnlyInDev(t *testing.T) {
	env := adminEnv(t, "prod")
	rc, out, errOut := runIn(t, env, "a-good-password\n", "admin", "bootstrap", "--email", "o@example.com", "--org-name", "Home", "--totp-secret", devSecret)
	if rc != 1 || !strings.Contains(errOut, "only allowed with RDESK_ENV=dev") || strings.Contains(out, devSecret) {
		t.Fatalf("rc %d, stderr %q", rc, errOut)
	}
}
