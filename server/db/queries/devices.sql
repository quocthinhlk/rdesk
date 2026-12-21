-- Enrollment tokens and devices. Every query that serves a request is scoped by org_id
-- (CLAUDE.md §7.10). Two lookups are not: the ones keyed by a secret the caller holds (the token
-- hash) or by the device ID of an agent that is still proving who it is. Both return the org_id
-- that everything after them uses.

-- name: CreateEnrollmentToken :one
INSERT INTO enrollment_tokens (id, org_id, token_hash, label, expires_at, max_uses, require_approval, created_by, created_at)
VALUES (@id, @org_id, @token_hash, @label, @expires_at, @max_uses, @require_approval, @created_by, @created_at)
RETURNING *;

-- name: ListEnrollmentTokens :many
SELECT * FROM enrollment_tokens
WHERE org_id = @org_id
ORDER BY created_at DESC, id DESC;

-- Tokens with the newest device each one enrolled (a web token enrolls at most one).
-- name: ListEnrollmentTokensWithDevice :many
SELECT t.id, t.org_id, t.label, t.expires_at, t.max_uses, t.used_count, t.require_approval, t.revoked_at,
       t.created_at, d.id AS device_id, d.name AS device_name
FROM enrollment_tokens t
LEFT JOIN devices d ON d.org_id = t.org_id AND d.id = (
    SELECT x.id FROM devices x
    WHERE x.org_id = t.org_id AND x.enrolled_via_token_id = t.id
    ORDER BY x.created_at DESC, x.id DESC
    LIMIT 1
)
WHERE t.org_id = @org_id
ORDER BY t.created_at DESC, t.id DESC;

-- Revoking a token ends the access of the devices it enrolled (ADR-0016).
-- name: RevokeDevicesOfToken :many
UPDATE devices SET status = 'revoked', revoked_at = @now
WHERE org_id = @org_id AND enrolled_via_token_id = @token_id AND status <> 'revoked'
RETURNING id;

-- name: ListDeviceIDs :many
SELECT id FROM devices WHERE org_id = @org_id;

-- name: GetEnrollmentToken :one
SELECT * FROM enrollment_tokens WHERE org_id = @org_id AND id = @id;

-- name: RevokeEnrollmentToken :execrows
UPDATE enrollment_tokens SET revoked_at = @now
WHERE org_id = @org_id AND id = @id AND revoked_at IS NULL;

-- Preview: no lock, nothing is consumed. The creator's username is for the masked display only.
-- name: PreviewEnrollmentToken :one
SELECT t.id, t.org_id, t.expires_at, t.max_uses, t.used_count, t.revoked_at,
       o.name AS org_name, COALESCE(u.username, '')::text AS creator_username
FROM enrollment_tokens t
JOIN organizations o ON o.id = t.org_id
LEFT JOIN users u ON u.id = t.created_by
WHERE t.token_hash = @token_hash;

-- Enroll: the row stays locked until the transaction ends, so concurrent requests are checked
-- one after another against the real used_count.
-- name: LockEnrollmentTokenByHash :one
SELECT t.id, t.org_id, t.expires_at, t.max_uses, t.used_count, t.revoked_at, t.require_approval
FROM enrollment_tokens t
WHERE t.token_hash = @token_hash
FOR UPDATE OF t;

-- name: IncrementEnrollmentTokenUse :exec
UPDATE enrollment_tokens SET used_count = used_count + 1
WHERE org_id = @org_id AND id = @id;

-- name: CreateDevice :one
INSERT INTO devices (id, org_id, name, platform, os_version, agent_version, public_key, key_alg, status,
                     enrolled_via_token_id, access_expires_at, created_at)
VALUES (@id, @org_id, @name, @platform, @os_version, @agent_version, @public_key, @key_alg, @status,
        @enrolled_via_token_id, @access_expires_at, @created_at)
RETURNING *;

-- name: GetDevice :one
SELECT * FROM devices WHERE org_id = @org_id AND id = @id;

-- name: ListDevices :many
SELECT * FROM devices WHERE org_id = @org_id ORDER BY created_at, id;

-- name: RenameDevice :one
UPDATE devices SET name = @name WHERE org_id = @org_id AND id = @id
RETURNING *;

-- Only a pending device can be approved.
-- name: ApproveDevice :one
UPDATE devices SET status = 'active'
WHERE org_id = @org_id AND id = @id AND status = 'pending'
RETURNING *;

-- A revoked device stays revoked; the row keeps its public key so that a later connection can be
-- told apart from an unknown device.
-- name: RevokeDevice :one
UPDATE devices SET status = 'revoked', revoked_at = @now
WHERE org_id = @org_id AND id = @id AND status <> 'revoked'
RETURNING *;

-- Agent authentication: the agent only knows its device ID.
-- name: GetDeviceForAuth :one
SELECT * FROM devices WHERE id = @id;

-- Gateway: the agent was heard from. Empty versions keep what is stored.
-- name: TouchDevice :exec
UPDATE devices
SET last_seen_at = @now,
    agent_version = COALESCE(NULLIF(@agent_version::text, ''), agent_version),
    os_version = COALESCE(NULLIF(@os_version::text, ''), os_version)
WHERE org_id = @org_id AND id = @id;

-- Gateway start-up: devices that connected before this process started, across organizations.
-- name: ListSeenDevices :many
SELECT * FROM devices WHERE status = 'active' AND last_seen_at IS NOT NULL;
