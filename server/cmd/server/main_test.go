package main

import (
	"context"
	"strings"
	"testing"
)

func runWith(t *testing.T, envVars map[string]string, args ...string) (int, string, string) {
	t.Helper()
	var out, errOut strings.Builder
	e := &env{
		stdin: strings.NewReader(""), stdout: &out, stderr: &errOut,
		lookup: func(k string) (string, bool) { v, ok := envVars[k]; return v, ok },
	}
	code := run(context.Background(), e, args)
	return code, out.String(), errOut.String()
}

func TestVersion(t *testing.T) {
	code, out, _ := runWith(t, nil, "version")
	if code != 0 || out != "rdesk server dev\n" {
		t.Fatalf("code %d, out %q", code, out)
	}
}

func TestServeStopsOnMissingConfig(t *testing.T) {
	code, _, errOut := runWith(t, map[string]string{"RDESK_PUBLIC_URL": "https://a.example.com"}, "serve")
	if code != 1 {
		t.Fatalf("code %d", code)
	}
	for _, want := range []string{"RDESK_DATABASE_URL", "RDESK_DATA_KEY", "docs/ops/config.md"} {
		if !strings.Contains(errOut, want) {
			t.Errorf("stderr %q does not mention %s", errOut, want)
		}
	}
}

func TestServeRejectsUnknownRole(t *testing.T) {
	code, _, errOut := runWith(t, nil, "serve", "--role=worker")
	if code != 1 || !strings.Contains(errOut, "worker") {
		t.Fatalf("code %d, stderr %q", code, errOut)
	}
}

func TestMigrateHasSubcommands(t *testing.T) {
	code, out, _ := runWith(t, nil, "migrate", "--help")
	if code != 0 {
		t.Fatalf("code %d", code)
	}
	for _, sub := range []string{"up", "down", "status"} {
		if !strings.Contains(out, sub) {
			t.Errorf("help lacks %s", sub)
		}
	}
}
