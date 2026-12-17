// Package authz carries the authenticated caller through a request. Every module reads the
// organization from here and passes it to its queries (CLAUDE.md §7.10).
package authz

import (
	"context"

	"github.com/google/uuid"
)

// Principal is the signed-in caller of a browser request.
type Principal struct {
	UserID    uuid.UUID
	OrgID     uuid.UUID
	SessionID uuid.UUID
	// MFAPassed is false between the password and the TOTP step.
	MFAPassed bool
}

type ctxKey struct{}

// WithPrincipal attaches p to ctx.
func WithPrincipal(ctx context.Context, p Principal) context.Context {
	return context.WithValue(ctx, ctxKey{}, p)
}

// FromContext returns the principal, if the request is authenticated.
func FromContext(ctx context.Context) (Principal, bool) {
	p, ok := ctx.Value(ctxKey{}).(Principal)
	return p, ok
}
