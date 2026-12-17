package ratelimit_test

import (
	"testing"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
)

func TestTokenBucket(t *testing.T) {
	c := clock.NewFake(time.Unix(0, 0))
	l := ratelimit.NewTokenBucket(c, 3, time.Minute) // one token every 20 s

	for i := 0; i < 3; i++ {
		if ok, _ := l.Allow("ip:1"); !ok {
			t.Fatalf("request %d refused", i)
		}
	}
	ok, wait := l.Allow("ip:1")
	if ok || wait != 20*time.Second {
		t.Fatalf("4th: ok=%v wait=%v, want refused with 20s", ok, wait)
	}
	if ok, _ := l.Allow("ip:2"); !ok {
		t.Fatal("another key is affected")
	}

	c.Advance(20 * time.Second)
	if ok, _ := l.Allow("ip:1"); !ok {
		t.Fatal("not refilled after 20s")
	}
	if ok, _ := l.Allow("ip:1"); ok {
		t.Fatal("refilled more than one token")
	}
}

func TestIdleBucketsAreDropped(t *testing.T) {
	c := clock.NewFake(time.Unix(0, 0))
	l := ratelimit.NewTokenBucket(c, 10, time.Minute)
	for i := 0; i < 100; i++ {
		l.Allow(string(rune('a' + i%26)))
	}
	c.Advance(2 * time.Minute)
	l.Allow("fresh")
	if l.Len() != 1 {
		t.Fatalf("Len = %d, want 1", l.Len())
	}
}
