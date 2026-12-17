package log_test

import (
	"bytes"
	"fmt"
	"strings"
	"testing"

	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
)

func TestSecretIsRedacted(t *testing.T) {
	var buf bytes.Buffer
	l, err := log.New(&buf, "info")
	if err != nil {
		t.Fatal(err)
	}
	l.Info("login", "password", log.Secret("hunter2"))
	if strings.Contains(buf.String(), "hunter2") || !strings.Contains(buf.String(), "[REDACTED]") {
		t.Fatalf("log = %s", buf.String())
	}
	if s := fmt.Sprint(log.Secret("hunter2")); s != "[REDACTED]" {
		t.Fatalf("fmt printed %q", s)
	}
}

func TestTokenPrefix(t *testing.T) {
	if got := log.TokenPrefix("rds_abcdefghijk"); got != "rds_ab…" {
		t.Fatalf("got %q", got)
	}
	if got := log.TokenPrefix("abc"); got != "[REDACTED]" {
		t.Fatalf("got %q", got)
	}
}
