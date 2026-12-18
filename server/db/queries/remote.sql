-- Remote sessions. The partial unique index remote_sessions_one_live_per_device_idx is the session
-- lock (CLAUDE.md §7.7): CreateRemoteSession fails with 23505 while the device has a live session.

-- name: CreateRemoteSession :one
INSERT INTO remote_sessions (id, org_id, device_id, user_id, web_session_id, state, started_at, user_agent)
VALUES (@id, @org_id, @device_id, @user_id, @web_session_id, 'requested', @started_at, @user_agent)
RETURNING *;

-- name: GetRemoteSession :one
SELECT * FROM remote_sessions WHERE org_id = @org_id AND id = @id;

-- name: GetLiveSessionByDevice :one
SELECT * FROM remote_sessions
WHERE org_id = @org_id AND device_id = @device_id AND state IN ('requested', 'connecting', 'active');

-- requested -> connecting
-- name: SetSessionConnecting :execrows
UPDATE remote_sessions SET state = 'connecting'
WHERE org_id = @org_id AND id = @id AND state = 'requested';

-- connecting -> active
-- name: SetSessionActive :execrows
UPDATE remote_sessions SET state = 'active', connected_at = @now, connection_type = @connection_type
WHERE org_id = @org_id AND id = @id AND state = 'connecting';

-- Ends a live session once: the caller that gets a row back is the one that ended it.
-- name: EndRemoteSession :one
UPDATE remote_sessions
SET state = 'ended', ended_at = @now, end_reason = @end_reason
WHERE org_id = @org_id AND id = @id AND state <> 'ended'
RETURNING *;

-- Startup recovery: sessions that were live when the process died. Across organizations, on purpose.
-- name: ListLiveRemoteSessions :many
SELECT * FROM remote_sessions WHERE state <> 'ended';
