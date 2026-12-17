// Package ratelimit limits how often a key (an IP, an account) may act.
package ratelimit

import (
	"math"
	"sync"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
)

// Limiter decides whether a key may act now.
type Limiter interface {
	// Allow takes one token. When it refuses, retryAfter says when a token is available.
	Allow(key string) (ok bool, retryAfter time.Duration)
}

// TokenBucket is an in-memory Limiter: each key gets `burst` tokens, refilled at `rate` per
// second.
type TokenBucket struct {
	mu      sync.Mutex
	clock   clock.Clock
	rate    float64
	burst   float64
	buckets map[string]*bucket
	lastGC  time.Time
}

type bucket struct {
	tokens float64
	last   time.Time
}

// NewTokenBucket allows `count` actions per `period` per key, all of them at once if unused.
func NewTokenBucket(c clock.Clock, count int, period time.Duration) *TokenBucket {
	return &TokenBucket{
		clock:   c,
		rate:    float64(count) / period.Seconds(),
		burst:   float64(count),
		buckets: map[string]*bucket{},
		lastGC:  c.Now(),
	}
}

// Allow implements Limiter.
func (l *TokenBucket) Allow(key string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.clock.Now()
	l.gc(now)

	b := l.buckets[key]
	if b == nil {
		b = &bucket{tokens: l.burst, last: now}
		l.buckets[key] = b
	}
	b.tokens = math.Min(l.burst, b.tokens+now.Sub(b.last).Seconds()*l.rate)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}
	wait := time.Duration((1 - b.tokens) / l.rate * float64(time.Second))
	return false, wait
}

// gc drops buckets that have refilled completely, so memory stays bounded by active keys.
func (l *TokenBucket) gc(now time.Time) {
	full := time.Duration(l.burst / l.rate * float64(time.Second))
	if now.Sub(l.lastGC) < full {
		return
	}
	l.lastGC = now
	for k, b := range l.buckets {
		if now.Sub(b.last) >= full {
			delete(l.buckets, k)
		}
	}
}

// Len returns the number of tracked keys.
func (l *TokenBucket) Len() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.buckets)
}
