// Command fakeagent is a stand-in for the macOS agent, for tests and end-to-end runs without a Mac.
// It is not part of the production image.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/fakeagent"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "fakeagent:", err)
		os.Exit(1)
	}
}

func run() error {
	var cfg fakeagent.Config
	var debug bool
	fs := flag.NewFlagSet("fakeagent", flag.ContinueOnError)
	fs.StringVar(&cfg.Server, "server", "http://localhost:8080", "base URL of the RDesk server")
	fs.StringVar(&cfg.Token, "token", os.Getenv("RDESK_ENROLL_TOKEN"), "enrollment token (first run only; or RDESK_ENROLL_TOKEN)")
	fs.StringVar(&cfg.StateDir, "state-dir", "./fakeagent-state", "directory for the device key, device id and input log")
	fs.StringVar(&cfg.Sandbox, "sandbox", "./fakeagent-sandbox", "the only directory the file channel can read and write")
	fs.StringVar(&cfg.DebugAddr, "debug-addr", "127.0.0.1:9191", "listen address of the debug HTTP server (loopback only); empty disables it")
	fs.BoolVar(&cfg.SimulateSleep, "simulate-sleep", false, "send WILL_SLEEP and disconnect once after connecting, then wake up")
	fs.DurationVar(&cfg.SleepFor, "sleep-for", 5*time.Second, "how long --simulate-sleep stays disconnected")
	fs.StringVar(&cfg.DeviceName, "name", "fakeagent", "device name used at enrollment")
	fs.BoolVar(&debug, "debug", false, "log at debug level")
	if err := fs.Parse(os.Args[1:]); err != nil {
		return err //nolint:wrapcheck // flag already printed the usage
	}
	level := slog.LevelInfo
	if debug {
		level = slog.LevelDebug
	}
	cfg.Logger = slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: level}))

	a, err := fakeagent.New(cfg)
	if err != nil {
		return err //nolint:wrapcheck // message is already specific
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if u := a.DebugURL(); u != "" {
		cfg.Logger.Info("debug server", "url", u)
	}
	if err := a.Run(ctx); err != nil && !errors.Is(err, context.Canceled) {
		return err //nolint:wrapcheck // message is already specific
	}
	return nil
}
