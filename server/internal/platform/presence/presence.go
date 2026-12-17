// Package presence keeps the online state of devices. Phase 1 runs in memory; the state is
// rebuilt as agents reconnect after a restart.
package presence

import (
	"context"
	"sync"
	"time"

	"github.com/google/uuid"
)

// State is the presence of a device, matching DevicePresenceState in proto/rdesk/v1/common.proto.
type State string

// Presence states.
const (
	StateOnline  State = "online"
	StateSleep   State = "sleep"
	StateOffline State = "offline"
)

// Entry is the presence of one device.
type Entry struct {
	OrgID           uuid.UUID
	DeviceID        uuid.UUID
	State           State
	Since           time.Time
	LastSeen        time.Time
	ActiveSessionID uuid.UUID // uuid.Nil when there is no session
}

// Store keeps presence per organization.
type Store interface {
	Set(ctx context.Context, e Entry) error
	Get(ctx context.Context, orgID, deviceID uuid.UUID) (Entry, bool, error)
	ListByOrg(ctx context.Context, orgID uuid.UUID) ([]Entry, error)
	// Watch delivers every later Set for the organization until ctx ends. A watcher that falls
	// behind misses updates and should call ListByOrg again.
	Watch(ctx context.Context, orgID uuid.UUID) <-chan Entry
}

// Memory is an in-process Store.
type Memory struct {
	mu       sync.RWMutex
	entries  map[uuid.UUID]map[uuid.UUID]Entry
	watchers map[uuid.UUID]map[chan Entry]struct{}
}

// NewMemory returns an empty store.
func NewMemory() *Memory {
	return &Memory{
		entries:  map[uuid.UUID]map[uuid.UUID]Entry{},
		watchers: map[uuid.UUID]map[chan Entry]struct{}{},
	}
}

// watchBuffer bounds how far a watcher can fall behind before it misses updates.
const watchBuffer = 64

// Set implements Store.
func (m *Memory) Set(_ context.Context, e Entry) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.entries[e.OrgID] == nil {
		m.entries[e.OrgID] = map[uuid.UUID]Entry{}
	}
	m.entries[e.OrgID][e.DeviceID] = e
	for ch := range m.watchers[e.OrgID] {
		select {
		case ch <- e:
		default:
		}
	}
	return nil
}

// Get implements Store.
func (m *Memory) Get(_ context.Context, orgID, deviceID uuid.UUID) (Entry, bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	e, ok := m.entries[orgID][deviceID]
	return e, ok, nil
}

// ListByOrg implements Store.
func (m *Memory) ListByOrg(_ context.Context, orgID uuid.UUID) ([]Entry, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make([]Entry, 0, len(m.entries[orgID]))
	for _, e := range m.entries[orgID] {
		out = append(out, e)
	}
	return out, nil
}

// Watch implements Store.
func (m *Memory) Watch(ctx context.Context, orgID uuid.UUID) <-chan Entry {
	ch := make(chan Entry, watchBuffer)
	m.mu.Lock()
	if m.watchers[orgID] == nil {
		m.watchers[orgID] = map[chan Entry]struct{}{}
	}
	m.watchers[orgID][ch] = struct{}{}
	m.mu.Unlock()

	go func() {
		<-ctx.Done()
		m.mu.Lock()
		delete(m.watchers[orgID], ch)
		if len(m.watchers[orgID]) == 0 {
			delete(m.watchers, orgID)
		}
		m.mu.Unlock()
		close(ch)
	}()
	return ch
}
