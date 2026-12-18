package gateway

import (
	"context"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/uuid"

	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/presence"
)

// Presence states as the gateway reports them. "unknown" has no stored form: it is what the server
// says when it does not know (docs/PROTOCOL.md 2.3).
const (
	StateUnknown presence.State = "unknown"
	StateOnline                 = presence.StateOnline
	StateSleep                  = presence.StateSleep
	StateOffline                = presence.StateOffline
)

// SleepMax is how long a device that went to sleep stays SLEEP once its agent is gone.
const SleepMax = 12 * time.Hour

// PresenceTopic is the Bus topic of an organization's presence changes.
func PresenceTopic(orgID uuid.UUID) string { return "presence." + orgID.String() }

// PresenceEvent is the payload published on PresenceTopic.
type PresenceEvent struct {
	OrgID           uuid.UUID
	DeviceID        uuid.UUID
	State           presence.State
	Since           time.Time
	LastSeen        time.Time // zero if never
	ActiveSessionID uuid.UUID
}

// View is the presence of one device as the API reports it.
type View struct {
	State           presence.State
	Since           time.Time
	LastSeen        *time.Time
	ActiveSessionID uuid.UUID
}

// Tracker applies the presence rules:
//
//	ONLINE  the agent is connected;
//	SLEEP   the agent's last StateUpdate before it vanished was WILL_SLEEP;
//	OFFLINE it vanished for any other reason;
//	UNKNOWN nothing is known since the server started (until PresenceTimeout has passed), or the
//	        device never connected.
//
// Every change is published on the Bus as a PresenceEvent. The state itself is behind
// presence.Store, so several nodes can share it later.
type Tracker struct {
	store   presence.Store
	bus     bus.Bus
	clock   clock.Clock
	started time.Time
	window  time.Duration

	mu         sync.Mutex // serializes read-modify-write of one entry
	orgs       map[uuid.UUID]struct{}
	windowDone atomic.Bool
}

// NewTracker returns a tracker. window is RDESK_PRESENCE_TIMEOUT.
func NewTracker(store presence.Store, b bus.Bus, clk clock.Clock, window time.Duration) *Tracker {
	return &Tracker{store: store, bus: b, clock: clk, started: clk.Now(), window: window, orgs: map[uuid.UUID]struct{}{}}
}

// WindowOpen reports whether the server still waits for agents to reconnect after a start.
func (t *Tracker) WindowOpen() bool { return t.clock.Now().Before(t.started.Add(t.window)) }

func (t *Tracker) publish(ctx context.Context, e presence.Entry) {
	t.bus.Publish(ctx, PresenceTopic(e.OrgID), PresenceEvent{
		OrgID: e.OrgID, DeviceID: e.DeviceID, State: e.State, Since: e.Since, LastSeen: e.LastSeen, ActiveSessionID: e.ActiveSessionID,
	})
}

// set stores the entry; it publishes when the state or the session changed.
func (t *Tracker) set(ctx context.Context, org, dev uuid.UUID, mutate func(e *presence.Entry)) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.orgs[org] = struct{}{}
	old, _, _ := t.store.Get(ctx, org, dev)
	e := old
	if e.DeviceID == uuid.Nil {
		e = presence.Entry{OrgID: org, DeviceID: dev, State: StateOffline, Since: t.clock.Now()}
	}
	mutate(&e)
	_ = t.store.Set(ctx, e)
	if e.State != old.State || e.ActiveSessionID != old.ActiveSessionID || old.DeviceID == uuid.Nil {
		t.publish(ctx, e)
	}
}

// Online marks the agent connected.
func (t *Tracker) Online(ctx context.Context, org, dev uuid.UUID) {
	now := t.clock.Now()
	t.set(ctx, org, dev, func(e *presence.Entry) {
		if e.State != StateOnline {
			e.State, e.Since = StateOnline, now
		}
		e.LastSeen = now
	})
}

// Gone marks the agent disconnected: SLEEP if it announced it was going to sleep, else OFFLINE.
func (t *Tracker) Gone(ctx context.Context, org, dev uuid.UUID, sleeping bool) {
	now := t.clock.Now()
	state := StateOffline
	if sleeping {
		state = StateSleep
	}
	t.set(ctx, org, dev, func(e *presence.Entry) { e.State, e.Since = state, now })
}

// Seen records a frame from the agent without publishing.
func (t *Tracker) Seen(ctx context.Context, org, dev uuid.UUID) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if e, ok, _ := t.store.Get(ctx, org, dev); ok {
		e.LastSeen = t.clock.Now()
		_ = t.store.Set(ctx, e)
	}
}

// SetActiveSession records which session holds the device (uuid.Nil: none).
func (t *Tracker) SetActiveSession(ctx context.Context, org, dev, session uuid.UUID) {
	t.set(ctx, org, dev, func(e *presence.Entry) { e.ActiveSessionID = session })
}

// IsOnline implements the remote service's Presence.
func (t *Tracker) IsOnline(ctx context.Context, org, dev uuid.UUID) bool {
	e, ok, _ := t.store.Get(ctx, org, dev)
	return ok && e.State == StateOnline
}

// View returns the presence of a device.
func (t *Tracker) View(ctx context.Context, d devicessvc.Device) View {
	if e, ok, _ := t.store.Get(ctx, d.OrgID, d.ID); ok {
		v := View{State: e.State, Since: e.Since, ActiveSessionID: e.ActiveSessionID}
		if !e.LastSeen.IsZero() {
			ls := e.LastSeen
			v.LastSeen = &ls
		}
		if v.State == StateSleep && t.clock.Now().Sub(e.Since) >= SleepMax {
			v.State = StateOffline
		}
		return v
	}
	if d.LastSeenAt != nil && !t.WindowOpen() {
		return View{State: StateOffline, Since: *d.LastSeenAt, LastSeen: d.LastSeenAt}
	}
	return View{State: StateUnknown, Since: d.CreatedAt, LastSeen: d.LastSeenAt}
}

// Expire publishes the two changes that happen by themselves: SLEEP entries older than SleepMax
// become OFFLINE, and once the start-up window has closed, devices seen before the start that never
// reconnected become OFFLINE. seen lists devices with a last_seen_at (nil: skip that part).
func (t *Tracker) Expire(ctx context.Context, seen func() []devicessvc.Device) {
	now := t.clock.Now()
	t.mu.Lock()
	orgs := make([]uuid.UUID, 0, len(t.orgs))
	for o := range t.orgs {
		orgs = append(orgs, o)
	}
	t.mu.Unlock()
	for _, org := range orgs {
		list, _ := t.store.ListByOrg(ctx, org)
		for _, e := range list {
			if e.State == StateSleep && now.Sub(e.Since) >= SleepMax {
				t.set(ctx, org, e.DeviceID, func(e *presence.Entry) { e.State, e.Since = StateOffline, now })
			}
		}
	}
	if t.WindowOpen() || seen == nil || t.windowDone.Load() {
		return
	}
	t.windowDone.Store(true)
	for _, d := range seen() {
		if _, ok, _ := t.store.Get(ctx, d.OrgID, d.ID); ok || d.LastSeenAt == nil {
			continue
		}
		ls := *d.LastSeenAt
		t.set(ctx, d.OrgID, d.ID, func(e *presence.Entry) { e.State, e.Since, e.LastSeen = StateOffline, ls, ls })
	}
}
