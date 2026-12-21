// Package service records security-relevant events in audit_logs.
package service

import (
	"context"
	"encoding/json"
	"fmt"
	"net/netip"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/audit/store"
)

// Actions. Metadata never holds passwords, codes, tokens or secrets (CLAUDE.md §7.3).
const (
	ActionLoginSuccess    = "auth.login.success"
	ActionLoginFailure    = "auth.login.failure"
	ActionTOTPFailure     = "auth.totp.failure"
	ActionLogout          = "auth.logout"
	ActionLocked          = "auth.locked"
	ActionUserCreated     = "user.created"
	ActionTOTPReset       = "user.totp_reset"
	ActionPasswordReset   = "user.password_reset"
	ActionSessionsRevoked = "user.sessions_revoked"
	ActionPasswordChanged = "user.password_changed"
	ActionPasswordRecover = "user.password_recovered"
	ActionRecoverFailure  = "auth.recover.failure"
	ActionTOTPEnabled     = "user.totp_enabled"
	ActionUserDisabled    = "user.disabled"
	ActionUserEnabled     = "user.enabled"
	ActionUserDeleted     = "user.deleted"

	ActionTokenCreated   = "token.created"
	ActionTokenRevoked   = "token.revoked"
	ActionTokenUsed      = "token.used"
	ActionTokenRejected  = "token.rejected"
	ActionDeviceEnrolled = "device.enrolled"
	ActionDeviceApproved = "device.approved"
	ActionDeviceRenamed  = "device.renamed"
	ActionDeviceRevoked  = "device.revoked"
)

// Actor types, matching the audit_logs check constraint.
const (
	ActorUser      = "user"
	ActorDevice    = "device"
	ActorSystem    = "system"
	ActorAnonymous = "anonymous"
)

// Entry is one event. Zero IDs and an invalid IP are stored as NULL.
type Entry struct {
	OrgID      uuid.UUID
	ActorType  string
	ActorID    uuid.UUID
	Action     string
	TargetType string
	TargetID   uuid.UUID
	IP         netip.Addr
	Metadata   map[string]any
}

// Recorder writes entries.
type Recorder struct {
	q *store.Queries
}

// New returns a recorder on db (a pool or a transaction).
func New(db store.DBTX) *Recorder { return &Recorder{q: store.New(db)} }

// WithTx returns a recorder that writes inside tx.
func (r *Recorder) WithTx(tx store.DBTX) *Recorder { return New(tx) }

// Record stores e.
func (r *Recorder) Record(ctx context.Context, e Entry) error {
	meta := []byte("{}")
	if len(e.Metadata) > 0 {
		b, err := json.Marshal(e.Metadata)
		if err != nil {
			return fmt.Errorf("audit: metadata: %w", err)
		}
		meta = b
	}
	params := store.InsertAuditLogParams{
		OrgID:     nullUUID(e.OrgID),
		ActorType: e.ActorType,
		ActorID:   nullUUID(e.ActorID),
		Action:    e.Action,
		TargetID:  nullUUID(e.TargetID),
		Metadata:  meta,
	}
	if e.TargetType != "" {
		params.TargetType = &e.TargetType
	}
	if e.IP.IsValid() {
		ip := e.IP
		params.IP = &ip
	}
	if err := r.q.InsertAuditLog(ctx, params); err != nil {
		return fmt.Errorf("audit: insert %s: %w", e.Action, err)
	}
	return nil
}

// List returns the latest entries of an organization.
func (r *Recorder) List(ctx context.Context, orgID uuid.UUID, limit int32) ([]store.AuditLog, error) {
	rows, err := r.q.ListAuditLogsByOrg(ctx, store.ListAuditLogsByOrgParams{OrgID: nullUUID(orgID), RowLimit: limit})
	if err != nil {
		return nil, fmt.Errorf("audit: list: %w", err)
	}
	return rows, nil
}

func nullUUID(id uuid.UUID) uuid.NullUUID {
	return uuid.NullUUID{UUID: id, Valid: id != uuid.Nil}
}

// Session actions (P08).
const (
	ActionSessionStarted   = "session.started"
	ActionSessionEnded     = "session.ended"
	ActionSessionTakenOver = "session.taken_over"
)
