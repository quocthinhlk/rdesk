-- Users are identities shared across organizations, so user queries are keyed by user, not org.
-- Web-session queries take org_id, except the token lookup that runs before the org is known.

-- name: CreateUser :one
INSERT INTO users (id, username, email, password_hash, totp_secret_enc, totp_enabled, recovery_codes_hash,
                   is_platform_admin, must_change_password, created_at)
VALUES (@id, @username, @email, @password_hash, @totp_secret_enc, @totp_enabled, @recovery_codes_hash,
        @is_platform_admin, @must_change_password, @created_at)
RETURNING *;

-- name: GetUserByUsername :one
SELECT * FROM users WHERE username = @username;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = @id;

-- Counts one failed password or second-factor attempt. On reaching the threshold the account is
-- locked until @lock_until and the counter restarts. Returns whether the account is now locked.
-- name: RecordAuthFailure :one
UPDATE users
SET failed_logins = CASE WHEN failed_logins + 1 >= @threshold::int THEN 0 ELSE failed_logins + 1 END,
    locked_until  = CASE WHEN failed_logins + 1 >= @threshold::int THEN @lock_until::timestamptz ELSE locked_until END
WHERE id = @id
RETURNING (locked_until IS NOT NULL AND locked_until > @now::timestamptz)::bool AS locked;

-- name: RecordLoginSuccess :exec
UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = @now WHERE id = @id;

-- Accepts a TOTP step only once: a code cannot be replayed, nor an older one used after it.
-- name: AdvanceTOTPStep :execrows
UPDATE users SET totp_last_step = @step WHERE id = @id AND totp_last_step < @step;

-- name: ConsumeRecoveryCode :execrows
UPDATE users
SET recovery_codes_hash = array_remove(recovery_codes_hash, @code_hash::bytea)
WHERE id = @id AND @code_hash::bytea = ANY (recovery_codes_hash);

-- name: SetPassword :exec
UPDATE users
SET password_hash = @password_hash, must_change_password = @must_change_password, failed_logins = 0, locked_until = NULL
WHERE id = @id;

-- Rehash after a parameter change keeps every other column.
-- name: RehashPassword :exec
UPDATE users SET password_hash = @password_hash WHERE id = @id;

-- name: SetTOTP :exec
UPDATE users
SET totp_secret_enc = @totp_secret_enc, totp_enabled = true, totp_last_step = 0,
    recovery_codes_hash = @recovery_codes_hash, totp_pending_enc = NULL
WHERE id = @id;

-- Web TOTP setup, step 1: the secret waits here until the user proves the app shows it.
-- name: SetPendingTOTP :exec
UPDATE users SET totp_pending_enc = @totp_pending_enc WHERE id = @id AND NOT totp_enabled;

-- Admin "reset TOTP": the user sets up TOTP again at the next sign-in.
-- name: ClearTOTP :exec
UPDATE users
SET totp_secret_enc = NULL, totp_enabled = false, totp_last_step = 0, totp_pending_enc = NULL,
    recovery_codes_hash = '{}'
WHERE id = @id;

-- name: SetUserDisabled :execrows
UPDATE users SET disabled_at = @disabled_at WHERE id = @id AND NOT is_platform_admin;

-- name: HasPlatformAdmin :one
SELECT EXISTS (SELECT 1 FROM users WHERE is_platform_admin)::bool;

-- Platform administration lists accounts across organizations; only platform admins reach it
-- (ADR-0015). Each account has the organization it owns.
-- name: ListUsersWithOrg :many
SELECT u.id, u.username, u.email, u.totp_enabled, u.must_change_password, u.is_platform_admin,
       u.created_at, u.last_login_at, u.disabled_at, u.locked_until, m.org_id
FROM users u
JOIN LATERAL (
    SELECT org_id FROM memberships WHERE user_id = u.id ORDER BY created_at, org_id LIMIT 1
) m ON true
ORDER BY u.created_at, u.id;

-- name: DeleteUser :execrows
DELETE FROM users WHERE id = @id AND NOT is_platform_admin;

-- name: CreateWebSession :exec
INSERT INTO web_sessions (id, token_hash, user_id, org_id, mfa_passed, ip, user_agent, created_at, last_seen_at, expires_at)
VALUES (@id, @token_hash, @user_id, @org_id, @mfa_passed, @ip, @user_agent, @created_at, @created_at, @expires_at);

-- The token hash identifies the session before its organization is known.
-- name: GetWebSessionByTokenHash :one
SELECT s.id, s.user_id, s.org_id, s.mfa_passed, s.created_at, s.last_seen_at, s.expires_at, s.revoked_at,
       u.disabled_at AS user_disabled_at, u.is_platform_admin, u.must_change_password
FROM web_sessions s
JOIN users u ON u.id = s.user_id
WHERE s.token_hash = @token_hash;

-- name: TouchWebSession :exec
UPDATE web_sessions SET last_seen_at = @now WHERE org_id = @org_id AND id = @id;

-- name: RevokeWebSession :execrows
UPDATE web_sessions SET revoked_at = @now
WHERE org_id = @org_id AND id = @id AND revoked_at IS NULL;

-- Revokes the user's sessions in every organization (admin "sessions revoke-all").
-- name: RevokeUserWebSessions :execrows
UPDATE web_sessions SET revoked_at = @now WHERE user_id = @user_id AND revoked_at IS NULL;

-- After a password change: sign out everywhere else.
-- name: RevokeOtherWebSessions :execrows
UPDATE web_sessions SET revoked_at = @now
WHERE user_id = @user_id AND id <> @keep_id AND revoked_at IS NULL;
