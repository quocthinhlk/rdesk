package bus_test

import (
	"context"
	"sync"
	"testing"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/bus"
)

func receive(t *testing.T, s bus.Subscription) bus.Event {
	t.Helper()
	select {
	case ev := <-s.C():
		return ev
	case <-time.After(time.Second):
		t.Fatal("no event")
		return bus.Event{}
	}
}

func TestFanOut(t *testing.T) {
	b := bus.NewMemory()
	a, c := b.Subscribe("device.presence", 4), b.Subscribe("device.presence", 4)
	other := b.Subscribe("session.ended", 4)
	defer a.Close()
	defer c.Close()
	defer other.Close()

	b.Publish(context.Background(), "device.presence", "online")
	if ev := receive(t, a); ev.Payload != "online" || ev.Topic != "device.presence" {
		t.Fatalf("a got %+v", ev)
	}
	if ev := receive(t, c); ev.Payload != "online" {
		t.Fatalf("c got %+v", ev)
	}
	select {
	case ev := <-other.C():
		t.Fatalf("other topic received %+v", ev)
	default:
	}
}

func TestSlowSubscriberDoesNotBlock(t *testing.T) {
	b := bus.NewMemory()
	slow := b.Subscribe("t", 1)
	defer slow.Close()
	done := make(chan struct{})
	go func() {
		for i := 0; i < 100; i++ {
			b.Publish(context.Background(), "t", i)
		}
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Publish blocked on a full subscriber")
	}
	if slow.Dropped() != 99 {
		t.Fatalf("dropped = %d, want 99", slow.Dropped())
	}
}

func TestCloseStopsDelivery(t *testing.T) {
	b := bus.NewMemory()
	s := b.Subscribe("t", 1)
	s.Close()
	s.Close() // idempotent
	b.Publish(context.Background(), "t", 1)
	if _, ok := <-s.C(); ok {
		t.Fatal("channel still open")
	}
}

func TestConcurrentPublishAndClose(_ *testing.T) {
	b := bus.NewMemory()
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(2)
		s := b.Subscribe("t", 8)
		go func() { defer wg.Done(); s.Close() }()
		go func() { defer wg.Done(); b.Publish(context.Background(), "t", 1) }()
	}
	wg.Wait()
}
