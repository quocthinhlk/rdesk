// Command server is the RDesk server: REST API, WebSocket gateway and admin CLI in one binary.
package main

import (
	"context"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"

	"github.com/spf13/cobra"

	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
)

// version is set at build time with -ldflags "-X main.version=...".
var version = "dev"

// env is what commands read from the process.
type env struct {
	stdin  io.Reader
	stdout io.Writer
	stderr io.Writer
	lookup func(string) (string, bool)
}

func (e *env) loadConfig() (*config.Config, error) {
	cfg, err := config.Load(e.lookup)
	if err != nil {
		return nil, fmt.Errorf("%w (see docs/ops/config.md)", err)
	}
	return cfg, nil
}

func newRootCmd(e *env) *cobra.Command {
	root := &cobra.Command{
		Use:           "server",
		Short:         "RDesk server",
		SilenceUsage:  true,
		SilenceErrors: true,
	}
	root.SetIn(e.stdin)
	root.SetOut(e.stdout)
	root.SetErr(e.stderr)
	root.AddCommand(newServeCmd(e), newMigrateCmd(e), newAdminCmd(e), newVersionCmd(e))
	return root
}

func newVersionCmd(e *env) *cobra.Command {
	return &cobra.Command{
		Use:   "version",
		Short: "Print the version",
		Args:  cobra.NoArgs,
		RunE: func(*cobra.Command, []string) error {
			_, err := fmt.Fprintf(e.stdout, "rdesk server %s\n", version)
			return err //nolint:wrapcheck // write error to stdout, nothing to add
		},
	}
}

// newAdminCmd groups the administration commands that later prompts add.
func newAdminCmd(_ *env) *cobra.Command {
	return &cobra.Command{
		Use:   "admin",
		Short: "Administration commands",
	}
}

func run(ctx context.Context, e *env, args []string) int {
	root := newRootCmd(e) //nolint:contextcheck // commands read ctx via cmd.Context()
	root.SetArgs(args)
	if err := root.ExecuteContext(ctx); err != nil {
		fmt.Fprintf(e.stderr, "rdesk: %v\n", err)
		return 1
	}
	return 0
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	code := run(ctx, &env{stdin: os.Stdin, stdout: os.Stdout, stderr: os.Stderr, lookup: os.LookupEnv}, os.Args[1:])
	stop()
	os.Exit(code)
}
