package app

import (
	"fmt"

	auditsvc "github.com/quocthinhlk/rdesk/server/internal/audit/service"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
	tenancysvc "github.com/quocthinhlk/rdesk/server/internal/tenancy/service"
)

// Services is the service layer that REST, WebSocket and CLI all call.
type Services struct {
	Audit    *auditsvc.Recorder
	Tenancy  *tenancysvc.Service
	Identity *identitysvc.Service
}

// NewServices wires the services on a database pool.
func NewServices(pool identitysvc.DB, clk clock.Clock, dataKey []byte, identity identitysvc.Config) (*Services, error) {
	sealer, err := crypto.NewSealer(dataKey)
	if err != nil {
		return nil, fmt.Errorf("app: %w", err)
	}
	audit := auditsvc.New(pool)
	tenancy := tenancysvc.New(pool, clk)
	id, err := identitysvc.New(identity, pool, clk, sealer, tenancy, audit)
	if err != nil {
		return nil, fmt.Errorf("app: %w", err)
	}
	return &Services{Audit: audit, Tenancy: tenancy, Identity: id}, nil
}
