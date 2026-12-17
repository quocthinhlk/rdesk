// Package dbtest starts PostgreSQL for integration tests. One container serves a whole test
// binary; every test gets its own database cloned from a migrated template.
package dbtest

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/testcontainers/testcontainers-go/modules/postgres"

	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

// Image is the PostgreSQL image used by tests; keep it equal to deploy/docker-compose.*.yml.
const Image = "postgres:19-alpine"

const template = "rdesk_template"

var (
	once     sync.Once
	adminDSN string
	startErr error
	counter  int
	mu       sync.Mutex
)

// start runs the container once per process. Ryuk removes it when the test binary exits.
func start() {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	c, err := postgres.Run(ctx, Image,
		postgres.WithDatabase("postgres"),
		postgres.WithUsername("rdesk"),
		postgres.WithPassword("rdesk-test"),
		postgres.BasicWaitStrategies(),
	)
	if err != nil {
		startErr = fmt.Errorf("start postgres: %w", err)
		return
	}
	adminDSN, startErr = c.ConnectionString(ctx, "sslmode=disable")
	if startErr != nil {
		return
	}
	startErr = createTemplate(ctx)
}

func createTemplate(ctx context.Context) error {
	conn, err := pgx.Connect(ctx, adminDSN)
	if err != nil {
		return fmt.Errorf("connect: %w", err)
	}
	defer conn.Close(ctx)
	if _, err := conn.Exec(ctx, "CREATE DATABASE "+template); err != nil {
		return fmt.Errorf("create template: %w", err)
	}
	pool, err := db.Open(ctx, withDatabase(adminDSN, template), 2)
	if err != nil {
		return err
	}
	defer pool.Close()
	m, err := db.NewMigrator(pool)
	if err != nil {
		return err
	}
	defer func() { _ = m.Close() }()
	if _, err := m.Up(ctx); err != nil {
		return err
	}
	return nil
}

func withDatabase(dsn, name string) string {
	u, err := url.Parse(dsn)
	if err != nil {
		panic(err)
	}
	u.Path = "/" + name
	return u.String()
}

func requireDocker(t testing.TB) {
	t.Helper()
	once.Do(start)
	if startErr != nil {
		if os.Getenv("CI") != "" {
			t.Fatalf("dbtest: %v", startErr)
		}
		t.Skipf("dbtest: %v (is Docker running?)", startErr)
	}
}

// NewDatabase creates an empty database (no migrations) and returns its DSN.
func NewDatabase(t testing.TB) string {
	t.Helper()
	return create(t, "template0")
}

// NewPool returns a pool on a fresh, fully migrated database, closed at the end of the test.
func NewPool(t testing.TB) *pgxpool.Pool {
	t.Helper()
	dsn := create(t, template)
	pool, err := db.Open(context.Background(), dsn, 4)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func create(t testing.TB, from string) string {
	t.Helper()
	requireDocker(t)
	mu.Lock()
	counter++
	name := fmt.Sprintf("t%d_%d", os.Getpid(), counter)
	mu.Unlock()

	ctx := context.Background()
	conn, err := pgx.Connect(ctx, adminDSN)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)
	if _, err := conn.Exec(ctx, fmt.Sprintf("CREATE DATABASE %s TEMPLATE %s", name, from)); err != nil {
		t.Fatal(err)
	}
	return withDatabase(adminDSN, name)
}
