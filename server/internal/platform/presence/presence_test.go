package presence_test

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/platform/ids"
	"github.com/quocthinhlk/rdesk/server/internal/platform/presence"
)

func TestSetGetList(t *testing.T) {
	ctx := context.Background()
	p := presence.NewMemory()
	orgA, orgB, dev := ids.New(), ids.New(), ids.New()
	now := time.Unix(1_700_000_000, 0)

	if err := p.Set(ctx, presence.Entry{OrgID: orgA, DeviceID: dev, State: presence.StateOnline, Since: now}); err != nil {
		t.Fatal(err)
	}
	e, ok, _ := p.Get(ctx, orgA, dev)
	if !ok || e.State != presence.StateOnline {
		t.Fatalf("Get = %+v, %v", e, ok)
	}
	if _, ok, _ := p.Get(ctx, orgB, dev); ok {
		t.Fatal("device visible from another organization")
	}
	if list, _ := p.ListByOrg(ctx, orgB); len(list) != 0 {
		t.Fatalf("org B lists %v", list)
	}
	if list, _ := p.ListByOrg(ctx, orgA); len(list) != 1 {
		t.Fatalf("org A lists %v", list)
	}
}

func TestWatchIsScopedToOrg(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	p := presence.NewMemory()
	orgA, orgB := ids.New(), ids.New()
	w := p.Watch(ctx, orgA)

	_ = p.Set(ctx, presence.Entry{OrgID: orgB, DeviceID: ids.New(), State: presence.StateOnline})
	dev := ids.New()
	_ = p.Set(ctx, presence.Entry{OrgID: orgA, DeviceID: dev, State: presence.StateSleep, ActiveSessionID: uuid.Nil})

	select {
	case e := <-w:
		if e.DeviceID != dev || e.State != presence.StateSleep {
			t.Fatalf("got %+v", e)
		}
	case <-time.After(time.Second):
		t.Fatal("no update")
	}

	cancel()
	select {
	case _, ok := <-w:
		if ok {
			t.Fatal("unexpected extra update")
		}
	case <-time.After(time.Second):
		t.Fatal("watch channel not closed after cancel")
	}
}

func TestSlowWatcherDoesNotBlockSet(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	p := presence.NewMemory()
	org := ids.New()
	_ = p.Watch(ctx, org) // never read
	done := make(chan struct{})
	go func() {
		for i := 0; i < 1000; i++ {
			_ = p.Set(ctx, presence.Entry{OrgID: org, DeviceID: ids.New()})
		}
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("Set blocked on a slow watcher")
	}
}
