// Package log builds the JSON logger and helpers that keep secrets out of logs.
package log

import (
	"context"
	"fmt"
	"io"
	"log/slog"
)

// New returns a JSON logger at the given level ("debug", "info", "warn", "error").
func New(w io.Writer, level string) (*slog.Logger, error) {
	var lv slog.Level
	if err := lv.UnmarshalText([]byte(level)); err != nil {
		return nil, fmt.Errorf("log level %q: %w", level, err)
	}
	return slog.New(slog.NewJSONHandler(w, &slog.HandlerOptions{Level: lv})), nil
}

type ctxKey struct{}

// WithContext stores a request-scoped logger in ctx.
func WithContext(ctx context.Context, l *slog.Logger) context.Context {
	return context.WithValue(ctx, ctxKey{}, l)
}

// FromContext returns the request-scoped logger, or slog.Default.
func FromContext(ctx context.Context) *slog.Logger {
	if l, ok := ctx.Value(ctxKey{}).(*slog.Logger); ok {
		return l
	}
	return slog.Default()
}

// Secret wraps a value that must never be logged. It logs as "[REDACTED]".
type Secret string

// LogValue implements slog.LogValuer.
func (Secret) LogValue() slog.Value { return slog.StringValue("[REDACTED]") }

// String keeps fmt from printing the value too.
func (Secret) String() string { return "[REDACTED]" }

// TokenPrefix returns the first 6 characters of a token, the most CLAUDE.md §7.3 allows in logs.
func TokenPrefix(token string) string {
	const n = 6
	if len(token) <= n {
		return "[REDACTED]"
	}
	return token[:n] + "…"
}
