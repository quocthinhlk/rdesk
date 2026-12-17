// Package apperr defines the errors services return. HTTP and WebSocket layers translate them
// to RFC 9457 problems or ErrorInfo; services never import those layers.
package apperr

import (
	"errors"
	"time"
)

// Kind classifies an error for the transport layers.
type Kind int

// Kinds, each with one HTTP status (see httpx).
const (
	KindInternal Kind = iota
	KindInvalid
	KindUnauthenticated
	KindForbidden
	KindNotFound
	KindConflict
	KindRateLimited
	KindNotImplemented
)

// Error is an expected failure with a stable machine code from docs/PROTOCOL.md §3.
type Error struct {
	Kind   Kind
	Code   string
	Detail string
	// RetryAfter is set for KindRateLimited.
	RetryAfter time.Duration
	// Extra holds additional problem members, for example "holder".
	Extra map[string]any
}

func (e *Error) Error() string {
	if e.Detail != "" {
		return e.Code + ": " + e.Detail
	}
	return e.Code
}

// New returns an Error.
func New(kind Kind, code, detail string) *Error {
	return &Error{Kind: kind, Code: code, Detail: detail}
}

// Common errors.
var (
	ErrNotFound        = New(KindNotFound, "not_found", "")
	ErrUnauthenticated = New(KindUnauthenticated, "unauthenticated", "")
	ErrForbidden       = New(KindForbidden, "forbidden", "")
	ErrNotImplemented  = New(KindNotImplemented, "not_implemented", "This endpoint is not implemented yet.")
)

// RateLimited returns a rate-limit error that tells the client when to retry.
func RateLimited(retryAfter time.Duration) *Error {
	return &Error{Kind: KindRateLimited, Code: "rate_limited", RetryAfter: retryAfter}
}

// Invalid returns a validation error.
func Invalid(detail string) *Error { return New(KindInvalid, "invalid_request", detail) }

// As extracts an *Error from err.
func As(err error) (*Error, bool) {
	var e *Error
	ok := errors.As(err, &e)
	return e, ok
}

// IsKind reports whether err is an *Error of the given kind.
func IsKind(err error, kind Kind) bool {
	e, ok := As(err)
	return ok && e.Kind == kind
}
