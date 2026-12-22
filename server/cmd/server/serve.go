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
	deviceshandler "github.com/quocthinhlk/rdesk/server/internal/devices/handler"
	"github.com/quocthinhlk/rdesk/server/internal/gateway"
	identityhandler "github.com/quocthinhlk/rdesk/server/internal/identity/handler"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	newshandler "github.com/quocthinhlk/rdesk/server/internal/news/handler"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	remotehandler "github.com/quocthinhlk/rdesk/server/internal/remote/handler"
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

	reg := metrics.New()
	clk := clock.Real{}
	svcs, err := app.NewServices(pool, clk, cfg.DataKeyBytes, app.DefaultServicesConfig(cfg), reg)
	if err != nil {
		return err
	}
	// ADR-0015: a fresh installation gets admin/123456, to be changed at the first sign-in. The
	// password is never logged (CLAUDE.md §7.3); docs/ops tells the operator what it is.
	created, err := svcs.Identity.EnsurePlatformAdmin(ctx)
	if err != nil {
		return err
	}
	if created {
		logger.WarnContext(ctx, "created the default platform administrator; sign in at /login now and change its password",
			"username", identitysvc.SeedAdminUsername)
	}
	opts := app.Options{
		Config: cfg, Logger: logger, Metrics: reg, DB: pool, Role: role,
		Identity: identityhandler.New(svcs.Identity), Auth: svcs.Identity,
		Devices:  deviceshandler.New(svcs.Devices).WithEnricher(app.NewDeviceEnricher(svcs)),
		Sessions: remotehandler.New(svcs.Remote),
		News:     newshandler.New(svcs.News),
	}
	// Headlines for the landing page, fetched in the background wherever REST is served.
	newsCtx, stopNews := context.WithCancel(context.WithoutCancel(ctx))
	defer stopNews()
	if role == app.RoleAll || role == app.RoleAPI {
		go svcs.News.Run(newsCtx)
	}
	// The gateway keeps live sessions and sockets in this process, so it runs wherever REST does too
	// (Phase 1 uses --role=all).
	gwDone := make(chan struct{})
	gwCtx, stopGateway := context.WithCancel(context.WithoutCancel(ctx))
	if role == app.RoleAll || role == app.RoleGateway {
		opts.Gateway = gateway.New(gateway.Deps{
			Config: gateway.DefaultConfig(cfg, identityhandler.CookieName), Clock: clk, Logger: logger, Metrics: reg,
			Devices: svcs.Devices, Sessions: svcs.Remote, Auth: svcs.Identity, Bus: svcs.Bus, Tracker: svcs.Tracker, Pool: pool,
		})
		go func() {
			defer close(gwDone)
			if err := opts.Gateway.Run(gwCtx); err != nil {
				logger.ErrorContext(ctx, "gateway stopped", "error", err)
			}
		}()
	} else {
		close(gwDone)
	}
	// connCtx outlives the request timeout; it ends at shutdown so long-lived handlers
	// (WebSocket) can close cleanly.
	connCtx, cancelConns := context.WithCancel(context.WithoutCancel(ctx))
	defer cancelConns()

	public := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           app.NewHandler(opts),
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
	// Sessions end and sockets close first, while the database is still there.
	stopGateway()
	<-gwDone
	err = errors.Join(runErr, public.Shutdown(shutdownCtx), internal.Shutdown(shutdownCtx))
	logger.InfoContext(shutdownCtx, "stopped")
	return err
}
