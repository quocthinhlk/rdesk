-- name: InsertAuditLog :exec
INSERT INTO audit_logs (org_id, actor_type, actor_id, action, target_type, target_id, ip, metadata)
VALUES (@org_id, @actor_type, @actor_id, @action, @target_type, @target_id, @ip, @metadata);

-- name: ListAuditLogsByOrg :many
SELECT * FROM audit_logs
WHERE org_id = @org_id
ORDER BY created_at DESC, id DESC
LIMIT @row_limit;
