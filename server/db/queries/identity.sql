-- Users are identities shared across organizations, so user queries are keyed by user, not org.
-- Web-session queries take org_id, except the token lookup that runs before the org is known.

-- name: CreateUser :one
INSERT INTO users (id, email, password_hash, totp_secret_enc, totp_enabled, recovery_codes_hash, created_at)
VALUES (@id, @email, @password_hash, @totp_secret_enc, @totp_enabled, @recovery_codes_hash, @created_at)
RETURNING *;

-- name: GetUserByEmail :one
SELECT * FROM users WHERE email = @email;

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
UPDATE users SET password_hash = @password_hash, failed_logins = 0, locked_until = NULL WHERE id = @id;

-- name: SetTOTP :exec
UPDATE users
SET totp_secret_enc = @totp_secret_enc, totp_enabled = true, totp_last_step = 0,
    recovery_codes_hash = @recovery_codes_hash
WHERE id = @id;

-- name: CreateWebSession :exec
INSERT INTO web_sessions (id, token_hash, user_id, org_id, mfa_passed, ip, user_agent, created_at, last_seen_at, expires_at)
VALUES (@id, @token_hash, @user_id, @org_id, @mfa_passed, @ip, @user_agent, @created_at, @created_at, @expires_at);

-- The token hash identifies the session before its organization is known.
-- name: GetWebSessionByTokenHash :one
SELECT s.id, s.user_id, s.org_id, s.mfa_passed, s.created_at, s.last_seen_at, s.expires_at, s.revoked_at,
       u.disabled_at AS user_disabled_at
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
