// Package bus carries events between modules. Phase 1 runs in memory; a Redis or NATS
// implementation can replace it when the server runs as several processes.
package bus

import (
	"context"
	"sync"
	"sync/atomic"
)

// Event is one published message.
type Event struct {
	Topic   string
	Payload any
}

// Bus publishes events to every subscriber of a topic.
type Bus interface {
	// Publish never blocks. A subscriber whose buffer is full misses the event.
	Publish(ctx context.Context, topic string, payload any)
	// Subscribe receives events published after the call. Close the subscription when done.
	Subscribe(topic string, buffer int) Subscription
}

// Subscription is one subscriber.
type Subscription interface {
	C() <-chan Event
	// Dropped counts events lost because the buffer was full.
	Dropped() uint64
	Close()
}

// Memory is an in-process Bus.
type Memory struct {
	mu     sync.RWMutex
	topics map[string]map[*memSub]struct{}
}

// NewMemory returns an empty in-memory bus.
func NewMemory() *Memory { return &Memory{topics: map[string]map[*memSub]struct{}{}} }

type memSub struct {
	bus     *Memory
	topic   string
	ch      chan Event
	dropped atomic.Uint64
	once    sync.Once
}

func (s *memSub) C() <-chan Event { return s.ch }
func (s *memSub) Dropped() uint64 { return s.dropped.Load() }

func (s *memSub) Close() {
	s.once.Do(func() {
		s.bus.mu.Lock()
		delete(s.bus.topics[s.topic], s)
		if len(s.bus.topics[s.topic]) == 0 {
			delete(s.bus.topics, s.topic)
		}
		s.bus.mu.Unlock()
		close(s.ch)
	})
}

// Subscribe implements Bus.
func (b *Memory) Subscribe(topic string, buffer int) Subscription {
	if buffer < 1 {
		buffer = 1
	}
	s := &memSub{bus: b, topic: topic, ch: make(chan Event, buffer)}
	b.mu.Lock()
	if b.topics[topic] == nil {
		b.topics[topic] = map[*memSub]struct{}{}
	}
	b.topics[topic][s] = struct{}{}
	b.mu.Unlock()
	return s
}

// Publish implements Bus. Sends happen under the read lock, so Close cannot close a channel
// that is being written to.
func (b *Memory) Publish(_ context.Context, topic string, payload any) {
	ev := Event{Topic: topic, Payload: payload}
	b.mu.RLock()
	defer b.mu.RUnlock()
	for s := range b.topics[topic] {
		select {
		case s.ch <- ev:
		default:
			s.dropped.Add(1)
		}
	}
}
