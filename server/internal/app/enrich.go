package app

import (
	"context"

	deviceshandler "github.com/quocthinhlk/rdesk/server/internal/devices/handler"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
)

// deviceEnricher gives device responses their presence and session.
type deviceEnricher struct{ s *Services }

// NewDeviceEnricher returns the enricher of the device handler.
func NewDeviceEnricher(s *Services) deviceshandler.Enricher { return deviceEnricher{s} }

func (e deviceEnricher) Presence(ctx context.Context, d devicessvc.Device) deviceshandler.PresenceInfo {
	v := e.s.Tracker.View(ctx, d)
	return deviceshandler.PresenceInfo{State: string(v.State), Since: v.Since, LastSeen: v.LastSeen}
}

func (e deviceEnricher) ActiveSession(_ context.Context, d devicessvc.Device) *deviceshandler.ActiveInfo {
	s, ok := e.s.Remote.ActiveSessionOf(d.ID)
	if !ok {
		return nil
	}
	return &deviceshandler.ActiveInfo{ID: s.ID, StartedAt: s.StartedAt, UserAgent: s.UserAgent}
}
