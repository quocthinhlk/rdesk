//go:build integration

package integration_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db/dbtest"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
)

var tables = []string{
	"organizations", "users", "memberships", "web_sessions", "enrollment_tokens",
	"devices", "remote_sessions", "audit_logs",
}

func tableCount(t *testing.T, pool *pgxpool.Pool) int {
	t.Helper()
	var n int
	err := pool.QueryRow(context.Background(),
		`SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1)`,
		tables).Scan(&n)
	if err != nil {
		t.Fatal(err)
	}
	return n
}

func TestMigrateUpDownUp(t *testing.T) {
	ctx := context.Background()
	pool, err := db.Open(ctx, dbtest.NewDatabase(t), 2)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	m, err := db.NewMigrator(pool)
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()

	res, err := m.Up(ctx)
	if err != nil || len(res) == 0 {
		t.Fatalf("up: %v %v", res, err)
	}
	if n := tableCount(t, pool); n != len(tables) {
		t.Fatalf("after up: %d of %d tables", n, len(tables))
	}
	st, err := m.Status(ctx)
	if err != nil || !st[0].Applied {
		t.Fatalf("status: %+v %v", st, err)
	}

	for {
		r, err := m.Down(ctx)
		if err != nil {
			t.Fatalf("down: %v", err)
		}
		if r == nil {
			break
		}
	}
	if n := tableCount(t, pool); n != 0 {
		t.Fatalf("after down: %d tables left", n)
	}

	if _, err := m.Up(ctx); err != nil {
		t.Fatalf("up again: %v", err)
	}
	if n := tableCount(t, pool); n != len(tables) {
		t.Fatalf("after second up: %d tables", n)
	}
}

func sqlState(err error) string {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code
	}
	return ""
}

// The schema itself refuses cross-organization references and a second live session.
func TestSchemaInvariants(t *testing.T) {
	ctx := context.Background()
	pool := dbtest.NewPool(t)
	exec := func(sql string, args ...any) error {
		_, err := pool.Exec(ctx, sql, args...)
		return err
	}
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}

	orgA, orgB, user, devA := ids.New(), ids.New(), ids.New(), ids.New()
	must(exec(`INSERT INTO organizations (id, name) VALUES ($1, 'A'), ($2, 'B')`, orgA, orgB))
	must(exec(`INSERT INTO users (id, username, email, password_hash) VALUES ($1, 'owner', 'Owner@Example.com', 'x')`, user))
	must(exec(`INSERT INTO memberships (org_id, user_id, role) VALUES ($1, $2, 'owner')`, orgA, user))
	must(exec(`INSERT INTO devices (id, org_id, name, platform, public_key, key_alg, status)
		VALUES ($1, $2, 'Mac', 'macos', '\x01', 'ecdsa-p256', 'active')`, devA, orgA))

	// citext: the same email with another case is a duplicate.
	if err := exec(`INSERT INTO users (id, username, email, password_hash) VALUES ($1, 'other', 'owner@example.COM', 'x')`, ids.New()); sqlState(err) != "23505" {
		t.Errorf("duplicate email accepted: %v", err)
	}
	// A session in org B cannot point at org A's device.
	if err := exec(`INSERT INTO remote_sessions (id, org_id, device_id, user_id, state) VALUES ($1, $2, $3, $4, 'requested')`,
		ids.New(), orgB, devA, user); sqlState(err) != "23503" {
		t.Errorf("cross-organization session accepted: %v", err)
	}
	// One live session per device.
	must(exec(`INSERT INTO remote_sessions (id, org_id, device_id, user_id, state) VALUES ($1, $2, $3, $4, 'active')`,
		ids.New(), orgA, devA, user))
	if err := exec(`INSERT INTO remote_sessions (id, org_id, device_id, user_id, state) VALUES ($1, $2, $3, $4, 'requested')`,
		ids.New(), orgA, devA, user); sqlState(err) != "23505" {
		t.Errorf("second live session accepted: %v", err)
	}
	// Ended sessions do not count.
	must(exec(`INSERT INTO remote_sessions (id, org_id, device_id, user_id, state) VALUES ($1, $2, $3, $4, 'ended')`,
		ids.New(), orgA, devA, user))
	// Role and status checks.
	if err := exec(`UPDATE memberships SET role = 'root'`); sqlState(err) != "23514" {
		t.Errorf("unknown role accepted: %v", err)
	}
}
