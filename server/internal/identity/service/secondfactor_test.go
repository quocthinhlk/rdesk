package service

import (
	"context"
	"strings"
	"testing"
	"time"
)

// RFC 6238 appendix B, SHA-1 secret, last 6 digits of the 8-digit values.
func TestTOTPMatchesRFC6238(t *testing.T) {
	secret := []byte("12345678901234567890")
	cases := []struct {
		unix int64
		code string
	}{{59, "287082"}, {1111111109, "081804"}, {1234567890, "005924"}, {2000000000, "279037"}}
	for _, tc := range cases {
		now := time.Unix(tc.unix, 0)
		if got := TOTPCode(secret, now); got != tc.code {
			t.Errorf("TOTPCode(%d) = %s, want %s", tc.unix, got, tc.code)
		}
		if step, ok := matchTOTP(secret, tc.code, now); !ok || step != tc.unix/30 {
			t.Errorf("matchTOTP(%d) = %d, %v", tc.unix, step, ok)
		}
	}
}

func TestTOTPDrift(t *testing.T) {
	secret := []byte("12345678901234567890")
	now := time.Unix(1_800_000_000, 0)
	for _, d := range []time.Duration{-30 * time.Second, 0, 30 * time.Second} {
		if _, ok := matchTOTP(secret, TOTPCode(secret, now.Add(d)), now); !ok {
			t.Errorf("drift %v rejected", d)
		}
	}
	for _, d := range []time.Duration{-90 * time.Second, 90 * time.Second} {
		if _, ok := matchTOTP(secret, TOTPCode(secret, now.Add(d)), now); ok {
			t.Errorf("drift %v accepted", d)
		}
	}
	for _, bad := range []string{"", "12345", "1234567", "abcdef"} {
		if _, ok := matchTOTP(secret, bad, now); ok {
			t.Errorf("%q accepted", bad)
		}
	}
}

func TestRecoveryCodes(t *testing.T) {
	codes, hashes := newRecoveryCodes()
	if len(codes) != RecoveryCodeCount || len(hashes) != RecoveryCodeCount {
		t.Fatalf("got %d codes", len(codes))
	}
	seen := map[string]bool{}
	for i, c := range codes {
		if len(c) != 19 || strings.Count(c, "-") != 3 || seen[c] {
			t.Fatalf("bad or duplicate code %q", c)
		}
		seen[c] = true
		for _, variant := range []string{c, strings.ToUpper(c), strings.ReplaceAll(c, "-", ""), " " + c} {
			norm, ok := normalizeRecoveryCode(variant)
			if !ok || string(hashRecoveryCode(norm)) != string(hashes[i]) {
				t.Errorf("variant %q not recognized", variant)
			}
		}
	}
	if _, ok := normalizeRecoveryCode("123456"); ok {
		t.Error("a TOTP code looks like a recovery code")
	}
}

func TestEnrollment(t *testing.T) {
	e, err := NewEnrollment("owner@example.com", nil)
	if err != nil {
		t.Fatal(err)
	}
	uri := e.URI("RDesk")
	if !strings.HasPrefix(uri, "otpauth://totp/RDesk:owner@example.com?") || !strings.Contains(uri, "secret="+e.SecretBase32()) {
		t.Fatalf("uri %s", uri)
	}
	now := time.Now()
	if !e.Check(TOTPCode(e.Secret, now), now) || e.Check("000000", now) && TOTPCode(e.Secret, now) != "000000" {
		t.Fatal("Check")
	}
	parsed, err := ParseTOTPSecret(strings.ToLower(e.SecretBase32()))
	if err != nil || string(parsed) != string(e.Secret) {
		t.Fatalf("ParseTOTPSecret: %v", err)
	}
	if _, err := NewEnrollment("a@b.c", []byte("short")); err == nil {
		t.Fatal("short secret accepted")
	}
}

var fastParams = PasswordParams{MemoryKiB: 1024, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32}

func TestPasswordHash(t *testing.T) {
	ctx := context.Background()
	h, err := newHasher(fastParams, 2)
	if err != nil {
		t.Fatal(err)
	}
	enc, err := h.hash(ctx, "correct horse")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(enc, "$argon2id$v=19$m=1024,t=1,p=1$") {
		t.Fatalf("encoding %s", enc)
	}
	if ok, err := h.verify(ctx, "correct horse", enc); !ok || err != nil {
		t.Fatalf("verify: %v %v", ok, err)
	}
	if ok, _ := h.verify(ctx, "wrong horse", enc); ok {
		t.Fatal("wrong password accepted")
	}
	if h.needsRehash(enc) {
		t.Fatal("same params need rehash")
	}
	stronger, _ := newHasher(PasswordParams{MemoryKiB: 2048, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32}, 1)
	if !stronger.needsRehash(enc) {
		t.Fatal("older params not detected")
	}
	// Verification uses the stored parameters, not the hasher's.
	if ok, _ := stronger.verify(ctx, "correct horse", enc); !ok {
		t.Fatal("stored params ignored")
	}
	for _, bad := range []string{"", "$argon2i$v=19$m=1,t=1,p=1$c2FsdA$a2V5", "$argon2id$v=19$m=x$a$b", "plain"} {
		if _, err := h.verify(ctx, "x", bad); err == nil {
			t.Errorf("malformed hash %q accepted", bad)
		}
	}
}

func TestDefaultPasswordParams(t *testing.T) {
	p := DefaultPasswordParams
	if p.MemoryKiB != 64*1024 || p.Time != 3 || p.Threads != 2 {
		t.Fatalf("defaults changed: %+v", p)
	}
}

func TestPasswordPolicy(t *testing.T) {
	if checkPasswordPolicy("1234567") == nil {
		t.Error("7 characters accepted")
	}
	if checkPasswordPolicy("12345678") != nil {
		t.Error("8 characters refused")
	}
	if checkPasswordPolicy("mật khẩu") != nil {
		t.Error("8 non-ASCII characters refused")
	}
	if checkPasswordPolicy(strings.Repeat("a", MaxPasswordLen+1)) == nil {
		t.Error("too long accepted")
	}
}
