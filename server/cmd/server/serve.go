package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"time"

	"github.com/spf13/cobra"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	identityhandler "github.com/quocthinhlk/rdesk/server/internal/identity/handler"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
)

// shutdownTimeout is how long in-flight requests get after SIGTERM.
const shutdownTimeout = 15 * time.Second

func newServeCmd(e *env) *cobra.Command {
	var roleFlag string
	cmd := &cobra.Command{
		Use:   "serve",
		Short: "Run the HTTP server",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			role, err := app.ParseRole(roleFlag)
			if err != nil {
				return err
			}
			return serve(cmd.Context(), e, role)
		},
	}
	cmd.Flags().StringVar(&roleFlag, "role", string(app.RoleAll), "route groups to serve: all, api or gateway")
	return cmd
}

func serve(ctx context.Context, e *env, role app.Role) error {
	cfg, err := e.loadConfig()
	if err != nil {
		return err
	}
	logger, err := log.New(e.stdout, cfg.LogLevel)
	if err != nil {
		return err
	}
	slog.SetDefault(logger)
	logger.InfoContext(ctx, "starting", "version", version, "role", role, "config", cfg.Redacted())

	pool, err := db.Open(ctx, cfg.DatabaseURL, cfg.DatabaseMaxCon)
	if err != nil {
		return err
	}
	defer pool.Close()

	svcs, err := app.NewServices(pool, clock.Real{}, cfg.DataKeyBytes, identitysvc.DefaultConfig(cfg))
	if err != nil {
		return err
	}

	reg := metrics.New()
	// connCtx outlives the request timeout; it ends at shutdown so long-lived handlers
	// (WebSocket) can close cleanly.
	connCtx, cancelConns := context.WithCancel(context.WithoutCancel(ctx))
	defer cancelConns()

	public := &http.Server{
		Addr: cfg.HTTPAddr,
		Handler: app.NewHandler(app.Options{
			Config: cfg, Logger: logger, Metrics: reg, DB: pool, Role: role,
			Identity: identityhandler.New(svcs.Identity), Auth: svcs.Identity,
		}),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    32 << 10,
		BaseContext:       func(net.Listener) context.Context { return connCtx },
		ErrorLog:          slog.NewLogLogger(logger.Handler(), slog.LevelWarn),
	}
	public.RegisterOnShutdown(cancelConns)

	metricsMux := http.NewServeMux()
	metricsMux.Handle("GET /metrics", reg.Handler())
	internal := &http.Server{
		Addr:              cfg.MetricsAddr,
		Handler:           metricsMux,
		ReadHeaderTimeout: 10 * time.Second,
	}

	errc := make(chan error, 2)
	for _, s := range []*http.Server{public, internal} {
		go func() {
			logger.InfoContext(ctx, "listening", "addr", s.Addr)
			if err := s.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
				errc <- fmt.Errorf("listen %s: %w", s.Addr, err)
			}
		}()
	}

	var runErr error
	select {
	case <-ctx.Done():
		logger.InfoContext(ctx, "shutting down", "timeout", shutdownTimeout.String())
	case runErr = <-errc:
	}

	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	err = errors.Join(runErr, public.Shutdown(shutdownCtx), internal.Shutdown(shutdownCtx))
	logger.InfoContext(shutdownCtx, "stopped")
	return err
}
