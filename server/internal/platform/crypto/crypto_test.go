package crypto_test

import (
	"bytes"
	"errors"
	"strings"
	"testing"

	"github.com/quocthinhlk/rdesk/server/internal/platform/crypto"
)

func TestNewToken(t *testing.T) {
	a, hashA := crypto.NewToken("rds_")
	b, _ := crypto.NewToken("rds_")
	if !strings.HasPrefix(a, "rds_") || len(a) != len("rds_")+43 {
		t.Fatalf("token %q has the wrong shape", a)
	}
	if a == b {
		t.Fatal("two tokens are equal")
	}
	if !crypto.Equal(hashA, crypto.HashToken(a)) || crypto.Equal(hashA, crypto.HashToken(b)) {
		t.Fatal("hash does not identify the token")
	}
}

func TestSealer(t *testing.T) {
	key := bytes.Repeat([]byte{7}, 32)
	s, err := crypto.NewSealer(key)
	if err != nil {
		t.Fatal(err)
	}
	sealed := s.Seal([]byte("JBSWY3DPEHPK3PXP"), []byte("user-1"))
	if bytes.Contains(sealed, []byte("JBSWY3DP")) {
		t.Fatal("plaintext visible in ciphertext")
	}
	got, err := s.Open(sealed, []byte("user-1"))
	if err != nil || string(got) != "JBSWY3DPEHPK3PXP" {
		t.Fatalf("Open = %q, %v", got, err)
	}

	if _, err := s.Open(sealed, []byte("user-2")); !errors.Is(err, crypto.ErrDecrypt) {
		t.Fatalf("other aad: %v", err)
	}
	tampered := bytes.Clone(sealed)
	tampered[len(tampered)-1] ^= 1
	if _, err := s.Open(tampered, []byte("user-1")); !errors.Is(err, crypto.ErrDecrypt) {
		t.Fatalf("tampered: %v", err)
	}
	if _, err := s.Open(sealed[:5], nil); !errors.Is(err, crypto.ErrDecrypt) {
		t.Fatalf("truncated: %v", err)
	}
	other, _ := crypto.NewSealer(bytes.Repeat([]byte{8}, 32))
	if _, err := other.Open(sealed, []byte("user-1")); !errors.Is(err, crypto.ErrDecrypt) {
		t.Fatalf("other key: %v", err)
	}
	if _, err := crypto.NewSealer(key[:16]); err == nil {
		t.Fatal("accepted a 16-byte key")
	}
}

func TestNewBase62Token(t *testing.T) {
	seen := map[string]bool{}
	for range 200 {
		tok, hash := crypto.NewBase62Token("rdt_")
		if len(tok) != len("rdt_")+43 || !strings.HasPrefix(tok, "rdt_") {
			t.Fatalf("token %q has the wrong shape", tok)
		}
		for _, r := range tok[4:] {
			if !strings.ContainsRune("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", r) {
				t.Fatalf("token %q has a non-base62 character %q", tok, r)
			}
		}
		if !crypto.Equal(hash, crypto.HashToken(tok)) {
			t.Fatal("hash does not match the token")
		}
		if seen[tok] {
			t.Fatal("duplicate token")
		}
		seen[tok] = true
	}
}
