package main

import (
	"context"
	"fmt"
	"time"

	"github.com/spf13/cobra"

	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

func newMigrateCmd(e *env) *cobra.Command {
	cmd := &cobra.Command{
		Use:   "migrate",
		Short: "Apply or inspect database migrations",
	}
	withMigrator := func(ctx context.Context, fn func(*db.Migrator) error) error {
		cfg, err := e.loadConfig()
		if err != nil {
			return err
		}
		pool, err := db.Open(ctx, cfg.DatabaseURL, 2)
		if err != nil {
			return err
		}
		defer pool.Close()
		m, err := db.NewMigrator(pool)
		if err != nil {
			return err
		}
		defer func() { _ = m.Close() }()
		return fn(m)
	}

	cmd.AddCommand(
		&cobra.Command{
			Use:   "up",
			Short: "Apply every pending migration",
			Args:  cobra.NoArgs,
			RunE: func(cmd *cobra.Command, _ []string) error {
				return withMigrator(cmd.Context(), func(m *db.Migrator) error {
					res, err := m.Up(cmd.Context())
					if err != nil {
						return err
					}
					for _, r := range res {
						fmt.Fprintf(e.stdout, "applied %d %s (%s)\n", r.Version, r.Source, r.Duration.Round(time.Millisecond))
					}
					if len(res) == 0 {
						fmt.Fprintln(e.stdout, "no pending migrations")
					}
					return nil
				})
			},
		},
		&cobra.Command{
			Use:   "down",
			Short: "Roll back the most recent migration",
			Args:  cobra.NoArgs,
			RunE: func(cmd *cobra.Command, _ []string) error {
				return withMigrator(cmd.Context(), func(m *db.Migrator) error {
					r, err := m.Down(cmd.Context())
					if err != nil {
						return err
					}
					if r == nil {
						fmt.Fprintln(e.stdout, "nothing to roll back")
						return nil
					}
					fmt.Fprintf(e.stdout, "rolled back %d %s\n", r.Version, r.Source)
					return nil
				})
			},
		},
		&cobra.Command{
			Use:   "status",
			Short: "List migrations and whether they are applied",
			Args:  cobra.NoArgs,
			RunE: func(cmd *cobra.Command, _ []string) error {
				return withMigrator(cmd.Context(), func(m *db.Migrator) error {
					st, err := m.Status(cmd.Context())
					if err != nil {
						return err
					}
					for _, s := range st {
						state := "pending"
						if s.Applied {
							state = "applied " + s.AppliedAt.UTC().Format(time.RFC3339)
						}
						fmt.Fprintf(e.stdout, "%04d %-24s %s\n", s.Version, s.Source, state)
					}
					return nil
				})
			},
		},
	)
	return cmd
}
