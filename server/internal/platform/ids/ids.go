// Package ids generates identifiers.
package ids

import "github.com/google/uuid"

// New returns a UUIDv7: time-ordered, so B-tree indexes stay compact (ADR-0002).
// uuid.NewV7 only fails when crypto/rand fails, which Go treats as fatal since 1.24.
func New() uuid.UUID { return uuid.Must(uuid.NewV7()) }
