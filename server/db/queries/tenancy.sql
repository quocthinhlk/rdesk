-- name: CreateOrganization :one
INSERT INTO organizations (id, name, created_at)
VALUES (@id, @name, @created_at)
RETURNING *;

-- name: GetOrganization :one
SELECT * FROM organizations WHERE id = @org_id;

-- name: CreateMembership :exec
INSERT INTO memberships (org_id, user_id, role, created_at)
VALUES (@org_id, @user_id, @role, @created_at);

-- name: GetMembership :one
SELECT m.org_id, m.user_id, m.role, o.name AS org_name
FROM memberships m
JOIN organizations o ON o.id = m.org_id
WHERE m.org_id = @org_id AND m.user_id = @user_id;

-- Organizations of one user, oldest membership first. Scoped by user, not org: this is how the
-- server learns which organization a signing-in user belongs to.
-- name: ListMembershipsByUser :many
SELECT m.org_id, m.user_id, m.role, o.name AS org_name
FROM memberships m
JOIN organizations o ON o.id = m.org_id
WHERE m.user_id = @user_id
ORDER BY m.created_at, m.org_id;

-- CLI only: resolves "the" organization when there is exactly one. The platform administrator's
-- organization (ADR-0015) holds no devices and does not count.
-- name: ListOrganizations :many
SELECT o.* FROM organizations o
WHERE NOT EXISTS (
    SELECT 1 FROM memberships m JOIN users u ON u.id = m.user_id
    WHERE m.org_id = o.id AND u.is_platform_admin
)
ORDER BY o.created_at, o.id LIMIT @row_limit;

-- name: GetOrgOwner :one
SELECT user_id FROM memberships
WHERE org_id = @org_id AND role = 'owner'
ORDER BY created_at, user_id
LIMIT 1;

-- Deleting an account deletes the organization it owns, with its devices, tokens and sessions.
-- name: DeleteOrganization :execrows
DELETE FROM organizations WHERE id = @org_id;
