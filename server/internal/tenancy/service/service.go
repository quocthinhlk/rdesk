// Package service manages organizations and memberships. Phase 1 has one organization created by
// the CLI, but every call is written for many.
package service

import (
	"context"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	"github.com/quocthinhlk/rdesk/server/internal/tenancy/store"
)

// Role of a member in an organization.
type Role string

// Roles, matching the memberships check constraint.
const (
	RoleOwner  Role = "owner"
	RoleAdmin  Role = "admin"
	RoleMember Role = "member"
)

// Org is an organization (tenant).
type Org struct {
	ID        uuid.UUID
	Name      string
	CreatedAt time.Time
}

// Membership links a user to an organization.
type Membership struct {
	OrgID   uuid.UUID
	OrgName string
	UserID  uuid.UUID
	Role    Role
}

// Service is the tenancy service.
type Service struct {
	q     *store.Queries
	clock clock.Clock
}

// New returns a service on db (a pool or a transaction).
func New(dbtx store.DBTX, clk clock.Clock) *Service {
	return &Service{q: store.New(dbtx), clock: clk}
}

// WithTx returns a copy that runs inside tx.
func (s *Service) WithTx(tx store.DBTX) *Service { return New(tx, s.clock) }

// CreateOrg creates an organization.
func (s *Service) CreateOrg(ctx context.Context, name string) (Org, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 200 {
		return Org{}, apperr.Invalid("Organization name must be 1 to 200 characters.")
	}
	o, err := s.q.CreateOrganization(ctx, store.CreateOrganizationParams{
		ID: ids.New(), Name: name, CreatedAt: s.clock.Now(),
	})
	if err != nil {
		return Org{}, fmt.Errorf("tenancy: create org: %w", err)
	}
	return Org{ID: o.ID, Name: o.Name, CreatedAt: o.CreatedAt}, nil
}

// AddMember gives a user a role in an organization.
func (s *Service) AddMember(ctx context.Context, orgID, userID uuid.UUID, role Role) error {
	switch role {
	case RoleOwner, RoleAdmin, RoleMember:
	default:
		return apperr.Invalid("Unknown role.")
	}
	err := s.q.CreateMembership(ctx, store.CreateMembershipParams{
		OrgID: orgID, UserID: userID, Role: string(role), CreatedAt: s.clock.Now(),
	})
	if err != nil {
		return fmt.Errorf("tenancy: add member: %w", err)
	}
	return nil
}

// MembershipsOfUser lists the organizations of a user, oldest first.
func (s *Service) MembershipsOfUser(ctx context.Context, userID uuid.UUID) ([]Membership, error) {
	rows, err := s.q.ListMembershipsByUser(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("tenancy: memberships: %w", err)
	}
	out := make([]Membership, 0, len(rows))
	for _, r := range rows {
		out = append(out, Membership{OrgID: r.OrgID, OrgName: r.OrgName, UserID: r.UserID, Role: Role(r.Role)})
	}
	return out, nil
}

// GetMembership returns the user's membership in orgID, or apperr.ErrNotFound when the user is not
// a member: the caller cannot tell another organization from a missing one.
func (s *Service) GetMembership(ctx context.Context, orgID, userID uuid.UUID) (Membership, error) {
	r, err := s.q.GetMembership(ctx, store.GetMembershipParams{OrgID: orgID, UserID: userID})
	if db.IsNotFound(err) {
		return Membership{}, apperr.ErrNotFound
	}
	if err != nil {
		return Membership{}, fmt.Errorf("tenancy: membership: %w", err)
	}
	return Membership{OrgID: r.OrgID, OrgName: r.OrgName, UserID: r.UserID, Role: Role(r.Role)}, nil
}

// SoleOrg returns the only organization, for the CLI of a Phase 1 install. With none or several it
// fails, and the caller must say which one it means.
func (s *Service) SoleOrg(ctx context.Context) (Org, error) {
	rows, err := s.q.ListOrganizations(ctx, 2)
	if err != nil {
		return Org{}, fmt.Errorf("tenancy: list orgs: %w", err)
	}
	switch len(rows) {
	case 0:
		return Org{}, apperr.New(apperr.KindNotFound, "not_found", "There is no organization yet. Run admin bootstrap first.")
	case 1:
		return Org{ID: rows[0].ID, Name: rows[0].Name, CreatedAt: rows[0].CreatedAt}, nil
	default:
		return Org{}, apperr.Invalid("There are several organizations; pass --org <id or username>.")
	}
}

// OrgOwner returns the oldest owner of an organization.
func (s *Service) OrgOwner(ctx context.Context, orgID uuid.UUID) (uuid.UUID, error) {
	id, err := s.q.GetOrgOwner(ctx, orgID)
	if db.IsNotFound(err) {
		return uuid.Nil, apperr.ErrNotFound
	}
	if err != nil {
		return uuid.Nil, fmt.Errorf("tenancy: owner: %w", err)
	}
	return id, nil
}

// DeleteOrg deletes an organization and, by cascade, its memberships, devices, tokens, sessions and
// audit entries. Only account deletion by the platform administrator calls it (ADR-0015).
func (s *Service) DeleteOrg(ctx context.Context, orgID uuid.UUID) error {
	n, err := s.q.DeleteOrganization(ctx, orgID)
	if err != nil {
		return fmt.Errorf("tenancy: delete org: %w", err)
	}
	if n == 0 {
		return apperr.ErrNotFound
	}
	return nil
}
