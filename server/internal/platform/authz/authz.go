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
	// PlatformAdmin manages accounts and may not use devices, tokens or sessions (ADR-0015).
	PlatformAdmin bool
	// MustChangePassword limits the session to changing the password until it is done.
	MustChangePassword bool
}

// MayUseDevices reports whether the caller may reach devices, tokens and remote sessions.
func (p Principal) MayUseDevices() bool {
	return p.MFAPassed && !p.PlatformAdmin && !p.MustChangePassword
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
