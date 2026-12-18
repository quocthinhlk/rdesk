package db

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Listen runs handler for every NOTIFY on channel until ctx ends. It holds one connection of the
// pool and re-establishes it with a short backoff when it breaks. Notifications sent while the
// connection is down are lost, so a consumer must not depend on them alone.
func Listen(ctx context.Context, pool *pgxpool.Pool, channel string, log *slog.Logger, handler func(payload string)) {
	backoff := 500 * time.Millisecond
	for ctx.Err() == nil {
		err := listenOnce(ctx, pool, channel, handler)
		if ctx.Err() != nil {
			return
		}
		log.WarnContext(ctx, "listen connection lost", "channel", channel, "error", err)
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		backoff = min(backoff*2, 10*time.Second)
	}
}

func listenOnce(ctx context.Context, pool *pgxpool.Pool, channel string, handler func(payload string)) error {
	c, err := pool.Acquire(ctx)
	if err != nil {
		return fmt.Errorf("db: listen acquire: %w", err)
	}
	defer c.Release()
	// The channel name is a constant of ours; quote it anyway.
	if _, err := c.Exec(ctx, "LISTEN "+quoteIdent(channel)); err != nil {
		return fmt.Errorf("db: listen: %w", err)
	}
	for {
		n, err := c.Conn().WaitForNotification(ctx)
		if err != nil {
			// Do not hand a broken connection back to the pool.
			_ = c.Conn().Close(context.WithoutCancel(ctx))
			return fmt.Errorf("db: wait for notification: %w", err)
		}
		handler(n.Payload)
	}
}

func quoteIdent(s string) string {
	out := []byte{'"'}
	for i := 0; i < len(s); i++ {
		if s[i] == '"' {
			out = append(out, '"')
		}
		out = append(out, s[i])
	}
	return string(append(out, '"'))
}
