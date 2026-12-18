package gateway

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/presence"
)

func newTracker(t *testing.T) (*Tracker, *clock.Fake, bus.Bus) {
	t.Helper()
	clk := clock.NewFake(time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC))
	b := bus.NewMemory()
	return NewTracker(presence.NewMemory(), b, clk, time.Minute), clk, b
}

func TestPresenceRules(t *testing.T) {
	ctx := context.Background()
	tr, clk, b := newTracker(t)
	org, dev := uuid.New(), uuid.New()
	d := devicessvc.Device{ID: dev, OrgID: org, CreatedAt: clk.Now()}
	sub := b.Subscribe(PresenceTopic(org), 8)
	defer sub.Close()

	if v := tr.View(ctx, d); v.State != StateUnknown {
		t.Fatalf("never connected: %v", v.State)
	}
	tr.Online(ctx, org, dev)
	if !tr.IsOnline(ctx, org, dev) || tr.View(ctx, d).State != StateOnline {
		t.Fatal("not online")
	}
	tr.Gone(ctx, org, dev, false)
	if v := tr.View(ctx, d); v.State != StateOffline {
		t.Fatalf("lost: %v", v.State)
	}
	tr.Online(ctx, org, dev)
	tr.Gone(ctx, org, dev, true)
	if v := tr.View(ctx, d); v.State != StateSleep {
		t.Fatalf("will sleep: %v", v.State)
	}
	clk.Advance(SleepMax + time.Second)
	if v := tr.View(ctx, d); v.State != StateOffline {
		t.Fatalf("slept for too long: %v", v.State)
	}

	var seen []presence.State
	for len(sub.C()) > 0 {
		seen = append(seen, (<-sub.C()).Payload.(PresenceEvent).State)
	}
	want := []presence.State{StateOnline, StateOffline, StateOnline, StateSleep}
	if len(seen) != len(want) {
		t.Fatalf("published %v, want %v", seen, want)
	}
	for i := range want {
		if seen[i] != want[i] {
			t.Fatalf("published %v, want %v", seen, want)
		}
	}
}

func TestPresenceUnknownWindowAfterStart(t *testing.T) {
	ctx := context.Background()
	tr, clk, _ := newTracker(t)
	seenAt := clk.Now().Add(-time.Hour)
	d := devicessvc.Device{ID: uuid.New(), OrgID: uuid.New(), CreatedAt: seenAt, LastSeenAt: &seenAt}

	if v := tr.View(ctx, d); v.State != StateUnknown {
		t.Fatalf("inside the start-up window: %v", v.State)
	}
	clk.Advance(time.Minute + time.Second)
	if v := tr.View(ctx, d); v.State != StateOffline {
		t.Fatalf("after the window: %v", v.State)
	}
}
