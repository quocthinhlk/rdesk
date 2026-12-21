-- Accounts managed from the web (ADR-0015) and tokens that bound a device's access (ADR-0016).
--
-- users: sign-in moves from email to username; email becomes optional. A platform admin manages
-- accounts and has no devices. must_change_password is set for passwords an admin chose (or the
-- seeded admin/123456). totp_pending_enc holds a secret between the two TOTP setup requests.
--
-- devices.access_expires_at is copied from the token at enrollment: past it, the agent can no
-- longer authenticate. NULL means no limit, which keeps every device enrolled before this migration.

-- +goose Up
ALTER TABLE users ADD COLUMN username citext;

-- Existing users get the local part of their email, cleaned to the username alphabet.
UPDATE users
SET username = regexp_replace(lower(split_part(email::text, '@', 1)), '[^a-z0-9._-]', '', 'g');
UPDATE users
SET username = 'user-' || left(id::text, 8)
WHERE length(username) < 2 OR username !~ '^[a-z0-9]';
UPDATE users
SET username = left(username, 55) || '-' || left(id::text, 8)
WHERE length(username) > 64
   OR EXISTS (SELECT 1 FROM users v WHERE v.username = users.username AND v.id < users.id);

ALTER TABLE users
    ALTER COLUMN username SET NOT NULL,
    ADD CONSTRAINT users_username_key UNIQUE (username),
    ADD CONSTRAINT users_username_check CHECK (username::text ~ '^[a-z0-9][a-z0-9._-]{1,63}$'),
    ALTER COLUMN email DROP NOT NULL,
    ADD COLUMN is_platform_admin boolean NOT NULL DEFAULT false,
    ADD COLUMN must_change_password boolean NOT NULL DEFAULT false,
    ADD COLUMN totp_pending_enc bytea;

ALTER TABLE devices ADD COLUMN access_expires_at timestamptz;

-- Tokens list the device they gave access to.
CREATE INDEX devices_enrolled_via_token_idx ON devices (org_id, enrolled_via_token_id);

-- +goose Down
DROP INDEX devices_enrolled_via_token_idx;
ALTER TABLE devices DROP COLUMN access_expires_at;
UPDATE users SET email = username || '@invalid.local' WHERE email IS NULL;
ALTER TABLE users
    DROP COLUMN totp_pending_enc,
    DROP COLUMN must_change_password,
    DROP COLUMN is_platform_admin,
    ALTER COLUMN email SET NOT NULL,
    DROP CONSTRAINT users_username_check,
    DROP CONSTRAINT users_username_key,
    DROP COLUMN username;
