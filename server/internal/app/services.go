package app

import (
	"context"
	"fmt"
	"log/slog"
	"net/netip"
	"time"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/gateway"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	newssvc "github.com/quocthinhlk/rdesk/server/internal/news/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
	"github.com/quocthinhlk/rdesk/server/internal/platform/metrics"
	"github.com/quocthinhlk/rdesk/server/internal/platform/presence"
	remotesvc "github.com/quocthinhlk/rdesk/server/internal/remote/service"
	tenancysvc "github.com/quocthinhlk/rdesk/server/internal/tenancy/service"
)

// Services is the service layer that REST, WebSocket and CLI all call.
type Services struct {
	Audit    *auditsvc.Recorder
	Tenancy  *tenancysvc.Service
	Identity *identitysvc.Service
	Devices  *devicessvc.Service
	Remote   *remotesvc.Service
	// News keeps the landing page's headlines; Run it to refresh them.
	News *newssvc.Service
	// Bus carries events between modules inside this process, for example device.revoked.
	Bus bus.Bus
	// Presence and Tracker hold the online state of devices (P08).
	Presence presence.Store
	Tracker  *gateway.Tracker
}

// ServicesConfig is the configuration of the service layer.
type ServicesConfig struct {
	Identity       identitysvc.Config
	Devices        devicessvc.Config
	Remote         remotesvc.Config
	News           newssvc.Config
	PresenceWindow time.Duration
}

// DefaultServicesConfig returns the production settings for the given configuration.
func DefaultServicesConfig(c *config.Config) ServicesConfig {
	return ServicesConfig{
		Identity: identitysvc.DefaultConfig(c), Devices: devicessvc.DefaultConfig(c),
		Remote: remotesvc.DefaultConfig(c), News: newssvc.DefaultConfig(c), PresenceWindow: c.PresenceTimeout,
	}
}

// totpConfirmer adapts the identity service to the session service.
type totpConfirmer struct{ id *identitysvc.Service }

func (t totpConfirmer) ConfirmTOTP(ctx context.Context, p authz.Principal, code string, ip netip.Addr) error {
	return t.id.ConfirmTOTP(ctx, p, code, identitysvc.RequestMeta{IP: ip}) //nolint:wrapcheck // apperr passes through
}

// NewServices wires the services on a database pool.
func NewServices(pool identitysvc.DB, clk clock.Clock, dataKey []byte, cfg ServicesConfig, m *metrics.Registry) (*Services, error) {
	sealer, err := crypto.NewSealer(dataKey)
	if err != nil {
		return nil, fmt.Errorf("app: %w", err)
	}
	audit := auditsvc.New(pool)
	tenancy := tenancysvc.New(pool, clk)
	id, err := identitysvc.New(cfg.Identity, pool, clk, sealer, tenancy, audit)
	if err != nil {
		return nil, fmt.Errorf("app: %w", err)
	}
	events := bus.NewMemory()
	devices := devicessvc.New(cfg.Devices, pool, clk, audit, events)
	id.SetOrgDevices(devices)
	store := presence.NewMemory()
	tracker := gateway.NewTracker(store, events, clk, cfg.PresenceWindow)
	remote := remotesvc.New(cfg.Remote, pool, clk, audit, events, devices, tracker, totpConfirmer{id}, m)
	return &Services{
		News:  newssvc.New(cfg.News, nil, clk, slog.Default()),
		Audit: audit, Tenancy: tenancy, Identity: id, Bus: events, Devices: devices, Remote: remote,
		Presence: store, Tracker: tracker,
	}, nil
}
