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

-- CLI only: Phase 1 resolves "the" organization when there is exactly one.
-- name: ListOrganizations :many
SELECT * FROM organizations ORDER BY created_at, id LIMIT @row_limit;

-- name: GetOrgOwner :one
SELECT user_id FROM memberships
WHERE org_id = @org_id AND role = 'owner'
ORDER BY created_at, user_id
LIMIT 1;
