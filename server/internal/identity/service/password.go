package service

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"
)

// PasswordParams are the Argon2id parameters. They are stored in every hash (PHC string format),
// so raising them later only affects new hashes; NeedsRehash finds the old ones.
type PasswordParams struct {
	MemoryKiB uint32
	Time      uint32
	Threads   uint8
	SaltLen   uint32
	KeyLen    uint32
}

// DefaultPasswordParams are m=64 MiB, t=3, p=2.
var DefaultPasswordParams = PasswordParams{MemoryKiB: 64 * 1024, Time: 3, Threads: 2, SaltLen: 16, KeyLen: 32}

// Password limits.
const (
	MinPasswordLen = 8
	MaxPasswordLen = 1024
)

// errBadHash means a stored hash cannot be parsed.
var errBadHash = errors.New("identity: malformed password hash")

// hasher bounds how many hashes run at once: each one takes MemoryKiB of RAM.
type hasher struct {
	params PasswordParams
	slots  chan struct{}
	// dummy is verified when the email is unknown, so the response time does not reveal it.
	dummy string
}

func newHasher(p PasswordParams, concurrency int) (*hasher, error) {
	if p.MemoryKiB == 0 || p.Time == 0 || p.Threads == 0 || p.SaltLen == 0 || p.KeyLen == 0 || concurrency < 1 {
		return nil, errors.New("identity: invalid password parameters")
	}
	h := &hasher{params: p, slots: make(chan struct{}, concurrency)}
	h.dummy = h.compute("rdesk-dummy-password")
	return h, nil
}

func (h *hasher) acquire(ctx context.Context) error {
	select {
	case h.slots <- struct{}{}:
		return nil
	case <-ctx.Done():
		return fmt.Errorf("identity: waiting for a hash slot: %w", ctx.Err())
	}
}

func (h *hasher) release() { <-h.slots }

// hash returns $argon2id$v=19$m=...,t=...,p=...$<salt>$<key> (unpadded base64).
func (h *hasher) hash(ctx context.Context, password string) (string, error) {
	if err := h.acquire(ctx); err != nil {
		return "", err
	}
	defer h.release()
	return h.compute(password), nil
}

func (h *hasher) compute(password string) string {
	p := h.params
	salt := make([]byte, p.SaltLen)
	_, _ = rand.Read(salt)
	key := argon2.IDKey([]byte(password), salt, p.Time, p.MemoryKiB, p.Threads, p.KeyLen)
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, p.MemoryKiB, p.Time, p.Threads,
		base64.RawStdEncoding.EncodeToString(salt), base64.RawStdEncoding.EncodeToString(key))
}

// verify compares in constant time with the parameters stored in encoded.
func (h *hasher) verify(ctx context.Context, password, encoded string) (bool, error) {
	p, salt, key, err := decodeHash(encoded)
	if err != nil {
		return false, err
	}
	if err := h.acquire(ctx); err != nil {
		return false, err
	}
	defer h.release()
	got := argon2.IDKey([]byte(password), salt, p.Time, p.MemoryKiB, p.Threads, uint32(len(key))) //nolint:gosec // key length is 32
	return subtle.ConstantTimeCompare(got, key) == 1, nil
}

// needsRehash reports whether encoded uses other parameters than the current ones.
func (h *hasher) needsRehash(encoded string) bool {
	p, _, key, err := decodeHash(encoded)
	if err != nil {
		return true
	}
	return p.MemoryKiB != h.params.MemoryKiB || p.Time != h.params.Time || p.Threads != h.params.Threads ||
		uint32(len(key)) != h.params.KeyLen //nolint:gosec // key length is 32
}

func decodeHash(encoded string) (PasswordParams, []byte, []byte, error) {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" {
		return PasswordParams{}, nil, nil, errBadHash
	}
	var version int
	if _, err := fmt.Sscanf(parts[2], "v=%d", &version); err != nil || version != argon2.Version {
		return PasswordParams{}, nil, nil, errBadHash
	}
	var p PasswordParams
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &p.MemoryKiB, &p.Time, &p.Threads); err != nil {
		return PasswordParams{}, nil, nil, errBadHash
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return PasswordParams{}, nil, nil, errBadHash
	}
	key, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil || len(key) == 0 {
		return PasswordParams{}, nil, nil, errBadHash
	}
	return p, salt, key, nil
}

// checkPasswordPolicy applies when a password is set, not when one is checked.
func checkPasswordPolicy(password string) error {
	n := len([]rune(password))
	if n < MinPasswordLen {
		return fmt.Errorf("password must be at least %d characters", MinPasswordLen)
	}
	if len(password) > MaxPasswordLen {
		return fmt.Errorf("password must be at most %d bytes", MaxPasswordLen)
	}
	return nil
}
