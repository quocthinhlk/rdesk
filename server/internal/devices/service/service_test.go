package service

import (
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
)

func TestMaskEmail(t *testing.T) {
	for in, want := range map[string]string{
		"thinh@gmail.com":  "t***@gmail.com",
		"a@b.co":           "a***@b.co",
		"Ünal@example.com": "Ü***@example.com",
		"":                 "***",
		"no-at-sign":       "***",
		"@example.com":     "***",
		"someone@":         "***",
		"x@y@z.com":        "x***@y@z.com",
	} {
		if got := MaskEmail(in); got != want {
			t.Errorf("MaskEmail(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestCleanText(t *testing.T) {
	long := strings.Repeat("é", 100)
	for name, tc := range map[string]struct {
		in    string
		limit int
		want  string
	}{
		"plain":            {"Thinh's MacBook Pro", 64, "Thinh's MacBook Pro"},
		"trims and folds":  {"  a \t\n b  ", 64, "a b"},
		"control chars":    {"a\x00b\x07c\x1b[31m", 64, "abc[31m"},
		"bidi override":    {"abc\u202Edef\u200B", 64, "abcdef"},
		"newline to space": {"line1\r\nline2", 64, "line1 line2"},
		"cut to 64 runes":  {long, 64, strings.Repeat("é", 64)},
		"no trailing gap":  {strings.Repeat("a", 63) + " bbb", 64, strings.Repeat("a", 63)},
		"invalid utf-8":    {"a\xffb", 64, "a\uFFFDb"},
		"only junk":        {"\x00\u200B \n", 64, ""},
		"emoji kept":       {"Mac 💻", 64, "Mac 💻"},
	} {
		t.Run(name, func(t *testing.T) {
			if got := cleanText(tc.in, tc.limit); got != tc.want {
				t.Errorf("cleanText(%q) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}

func TestTokenRefusal(t *testing.T) {
	now := time.Date(2027, 1, 4, 9, 0, 0, 0, time.UTC)
	past, future := now.Add(-time.Second), now.Add(time.Hour)
	one, three := int32(1), int32(3)
	for name, tc := range map[string]struct {
		st   tokenState
		want string
	}{
		"fresh":              {tokenState{maxUses: &one}, ""},
		"never expires":      {tokenState{}, ""},
		"before expiry":      {tokenState{expiresAt: &future, maxUses: &three, usedCount: 2}, ""},
		"expired":            {tokenState{expiresAt: &past, maxUses: &one}, reasonExpired},
		"expires right now":  {tokenState{expiresAt: &now, maxUses: &one}, reasonExpired},
		"used up":            {tokenState{maxUses: &one, usedCount: 1}, reasonExhausted},
		"revoked":            {tokenState{maxUses: &one, revokedAt: &past}, reasonRevoked},
		"revoked beats used": {tokenState{maxUses: &one, usedCount: 1, revokedAt: &past}, reasonRevoked},
	} {
		t.Run(name, func(t *testing.T) {
			if got := tc.st.refusal(now); got != tc.want {
				t.Errorf("refusal = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestTokenPrefixIsShort(t *testing.T) {
	if got := tokenPrefix("rdt_abcdefghijklmnop"); got != "rdt_ab" {
		t.Errorf("got %q", got)
	}
	if got := tokenPrefix("ab"); got != "ab" {
		t.Errorf("got %q", got)
	}
	if got := tokenPrefix("\xff\xfe\xfd\xfc\xfb\xfa\xf9"); utf8.RuneCountInString(got) > 6 {
		t.Errorf("not bounded: %q", got)
	}
}

func TestChallengeSingleUseAndExpiry(t *testing.T) {
	clk := clock.NewFake(time.Date(2027, 1, 4, 9, 0, 0, 0, time.UTC))
	cs := newChallengeStore(clk, 30*time.Second)
	dev, other := uuid.New(), uuid.New()

	c, err := cs.issue(dev)
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Nonce) != NonceBytes {
		t.Fatalf("nonce is %d bytes", len(c.Nonce))
	}
	if !cs.take(c.Nonce, dev) {
		t.Fatal("fresh nonce refused")
	}
	if cs.take(c.Nonce, dev) {
		t.Fatal("nonce accepted twice")
	}

	// Another device's ID spends the nonce too.
	c, _ = cs.issue(dev)
	if cs.take(c.Nonce, other) {
		t.Fatal("nonce accepted for another device")
	}
	if cs.take(c.Nonce, dev) {
		t.Fatal("a failed attempt must still use the nonce up")
	}

	c, _ = cs.issue(dev)
	clk.Advance(30 * time.Second)
	if cs.take(c.Nonce, dev) {
		t.Fatal("expired nonce accepted")
	}

	if cs.take([]byte("never issued"), dev) {
		t.Fatal("unknown nonce accepted")
	}
}

func TestChallengeStoreIsBounded(t *testing.T) {
	clk := clock.NewFake(time.Date(2027, 1, 4, 9, 0, 0, 0, time.UTC))
	cs := newChallengeStore(clk, 30*time.Second)
	dev := uuid.New()
	for range maxOutstanding {
		if _, err := cs.issue(dev); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := cs.issue(dev); err == nil {
		t.Fatal("store grew past its bound")
	}
	clk.Advance(31 * time.Second)
	if _, err := cs.issue(dev); err != nil {
		t.Fatalf("expired entries were not swept: %v", err)
	}
	if n := len(cs.items); n != 1 {
		t.Fatalf("%d items after the sweep, want 1", n)
	}
}
