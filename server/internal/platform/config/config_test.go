package config_test

import (
	"encoding/base64"
	"strings"
	"testing"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
)

var validKey = base64.StdEncoding.EncodeToString(make([]byte, 32))

func lookup(env map[string]string) func(string) (string, bool) {
	return func(k string) (string, bool) { v, ok := env[k]; return v, ok }
}

func valid() map[string]string {
	//nolint:gosec // fake password; the tests check it never leaks
	return map[string]string{
		"RDESK_PUBLIC_URL":   "https://rdesk.example.com",
		"RDESK_DATABASE_URL": "postgres://rdesk:hunter2-secret@db:5432/rdesk",
		"RDESK_DATA_KEY":     validKey,
	}
}

func TestLoadDefaults(t *testing.T) {
	cfg, err := config.Load(lookup(valid()))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.HTTPAddr != ":8080" || cfg.SessionIdleTTL != 2*time.Hour || cfg.LoginRateLimit.Count != 10 {
		t.Errorf("unexpected defaults: %+v", cfg)
	}
	if cfg.PublicOrigin.String() != "https://rdesk.example.com" {
		t.Errorf("origin = %s", cfg.PublicOrigin)
	}
}

func TestLoadRejects(t *testing.T) {
	cases := map[string]struct {
		set  map[string]string
		drop string
		want string
	}{
		"missing public url": {drop: "RDESK_PUBLIC_URL", want: "RDESK_PUBLIC_URL"},
		"missing data key":   {drop: "RDESK_DATA_KEY", want: "RDESK_DATA_KEY"},
		"short data key":     {set: map[string]string{"RDESK_DATA_KEY": "c2hvcnQ="}, want: "32 bytes"},
		"http in prod":       {set: map[string]string{"RDESK_PUBLIC_URL": "http://localhost:8080"}, want: "https"},
		"url with path":      {set: map[string]string{"RDESK_PUBLIC_URL": "https://a.example.com/app"}, want: "origin"},
		"bad proxy":          {set: map[string]string{"RDESK_TRUSTED_PROXIES": "10.0.0.0/8,nope"}, want: "nope"},
		"bad rate":           {set: map[string]string{"RDESK_LOGIN_RATE": "ten"}, want: "RDESK_LOGIN_RATE"},
		"idle over absolute": {set: map[string]string{"RDESK_SESSION_IDLE_TTL": "48h"}, want: "idle"},
		"bad env":            {set: map[string]string{"RDESK_ENV": "staging"}, want: "RDESK_ENV"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			env := valid()
			delete(env, tc.drop)
			for k, v := range tc.set {
				env[k] = v
			}
			_, err := config.Load(lookup(env))
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("got %v, want an error mentioning %q", err, tc.want)
			}
			if strings.Contains(err.Error(), "hunter2") {
				t.Fatal("error leaks the database password")
			}
		})
	}
}

func TestDevAllowsLocalhostHTTP(t *testing.T) {
	env := valid()
	env["RDESK_ENV"] = "dev"
	env["RDESK_PUBLIC_URL"] = "http://localhost:8080"
	if _, err := config.Load(lookup(env)); err != nil {
		t.Fatal(err)
	}
}

func TestTrustedProxies(t *testing.T) {
	env := valid()
	env["RDESK_TRUSTED_PROXIES"] = "10.1.2.3, 172.16.0.0/12"
	cfg, err := config.Load(lookup(env))
	if err != nil {
		t.Fatal(err)
	}
	if len(cfg.TrustedPrefixes) != 2 || cfg.TrustedPrefixes[0].String() != "10.1.2.3/32" {
		t.Fatalf("prefixes = %v", cfg.TrustedPrefixes)
	}
}

func TestRedactedHidesSecrets(t *testing.T) {
	cfg, err := config.Load(lookup(valid()))
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range cfg.Redacted() {
		s, _ := v.(string)
		if strings.Contains(s, "hunter2") || s == validKey {
			t.Fatalf("secret in redacted config: %v", cfg.Redacted())
		}
	}
}
