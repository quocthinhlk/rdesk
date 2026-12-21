package service

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"errors"
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"

	"github.com/quocthinhlk/rdesk/server/internal/devices/store"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

// AuthContext prefixes every signed message. It carries a version, so a new scheme cannot be
// confused with this one (ADR-0004).
const AuthContext = "rdesk-agent-auth-v1"

// NonceBytes is the size of a challenge nonce.
const NonceBytes = 32

// maxOutstanding bounds the challenges waiting for an answer; anyone can ask for one.
const maxOutstanding = 10_000

// Errors of device authentication. A wrong signature, an unknown device, an unknown, spent or
// expired nonce all give ErrAuthFailed, so a caller learns nothing about which one it was.
var (
	ErrAuthFailed    = apperr.New(apperr.KindUnauthenticated, "unauthenticated", "Device authentication failed.")
	ErrDeviceRevoked = apperr.New(apperr.KindForbidden, "device_revoked", "The device was revoked.")
	ErrDevicePending = apperr.New(apperr.KindForbidden, "device_pending", "The device is waiting for approval.")
)

// Challenge is a nonce the agent must sign within its lifetime.
type Challenge struct {
	Nonce     []byte
	ExpiresAt time.Time
}

type challenge struct {
	deviceID uuid.UUID
	expires  time.Time
}

// challengeStore keeps outstanding nonces in memory. Phase 1 runs one process; with several, the
// nonce must live where every gateway can reach it.
type challengeStore struct {
	mu        sync.Mutex
	clock     clock.Clock
	ttl       time.Duration
	items     map[string]challenge
	lastSweep time.Time
}

func newChallengeStore(c clock.Clock, ttl time.Duration) *challengeStore {
	return &challengeStore{clock: c, ttl: ttl, items: map[string]challenge{}, lastSweep: c.Now()}
}

func (c *challengeStore) sweep(now time.Time) {
	for k, v := range c.items {
		if !now.Before(v.expires) {
			delete(c.items, k)
		}
	}
	c.lastSweep = now
}

func (c *challengeStore) issue(deviceID uuid.UUID) (Challenge, error) {
	nonce := make([]byte, NonceBytes)
	_, _ = rand.Read(nonce) // never fails since Go 1.24
	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.clock.Now()
	if len(c.items) >= maxOutstanding || now.Sub(c.lastSweep) >= c.ttl {
		c.sweep(now)
	}
	if len(c.items) >= maxOutstanding {
		return Challenge{}, apperr.RateLimited(c.ttl)
	}
	exp := now.Add(c.ttl)
	c.items[string(nonce)] = challenge{deviceID: deviceID, expires: exp}
	return Challenge{Nonce: nonce, ExpiresAt: exp}, nil
}

// take removes the nonce and reports whether it was valid for deviceID. The nonce is gone after
// the first attempt, right or wrong, so it cannot be tried again.
func (c *challengeStore) take(nonce []byte, deviceID uuid.UUID) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	ch, ok := c.items[string(nonce)]
	delete(c.items, string(nonce))
	return ok && ch.deviceID == deviceID && c.clock.Now().Before(ch.expires)
}

// IssueChallenge returns a fresh nonce for deviceID. It does not check that the device exists, so
// the answer cannot be used to find out which IDs are real.
func (s *Service) IssueChallenge(_ context.Context, deviceID uuid.UUID) (Challenge, error) {
	return s.challenges.issue(deviceID)
}

// Authenticated is a device that proved it holds its private key.
type Authenticated struct {
	Device Device
}

// Verify checks the agent's answer to a challenge: the nonce must be one IssueChallenge returned
// for deviceID, unexpired and unused, and signature must be an ECDSA P-256 signature over
// SignedMessage(nonce, deviceID). Only a device with status active passes. The status is checked
// after the signature, so only the owner of the key learns that a device is revoked.
func (s *Service) Verify(ctx context.Context, deviceID uuid.UUID, nonce, signature []byte) (Authenticated, error) {
	if !s.challenges.take(nonce, deviceID) {
		return Authenticated{}, ErrAuthFailed
	}
	// Not scoped by org: the agent knows only its device ID. The row gives the org for everything after.
	row, err := s.q.GetDeviceForAuth(ctx, deviceID)
	if db.IsNotFound(err) {
		return Authenticated{}, ErrAuthFailed
	}
	if err != nil {
		return Authenticated{}, fmt.Errorf("devices: auth lookup: %w", err)
	}
	if !verifyStored(row, nonce, signature) {
		return Authenticated{}, ErrAuthFailed
	}
	switch Status(row.Status) {
	case StatusActive:
		d := toDevice(row)
		if d.AccessExpired(s.clock.Now()) {
			// The token's time is up (ADR-0016): to the agent this is the same as a revoke.
			return Authenticated{}, ErrDeviceRevoked
		}
		return Authenticated{Device: d}, nil
	case StatusRevoked:
		return Authenticated{}, ErrDeviceRevoked
	default:
		return Authenticated{}, ErrDevicePending
	}
}

func verifyStored(row store.Device, nonce, signature []byte) bool {
	return row.KeyAlg == KeyAlgP256 && VerifySignature(row.PublicKey, nonce, row.ID, signature)
}

// SignedMessage is what the agent signs: AuthContext || nonce || device_id, where device_id is the
// canonical text form of the UUID (lowercase, hyphenated).
func SignedMessage(nonce []byte, deviceID uuid.UUID) []byte {
	var b bytes.Buffer
	b.WriteString(AuthContext)
	b.Write(nonce)
	b.WriteString(deviceID.String())
	return b.Bytes()
}

// VerifySignature reports whether signature (ASN.1 DER) is a valid ECDSA P-256 + SHA-256
// signature of SignedMessage(nonce, deviceID) under publicKey (SPKI DER). The Swift agent uses
// the same vectors (testdata/p256_vectors.json).
func VerifySignature(publicKey, nonce []byte, deviceID uuid.UUID, signature []byte) bool {
	pub, err := ParsePublicKey(publicKey)
	if err != nil {
		return false
	}
	sum := sha256.Sum256(SignedMessage(nonce, deviceID))
	return ecdsa.VerifyASN1(pub, sum[:], signature)
}

// ParsePublicKey accepts exactly a P-256 key in canonical SPKI DER. Re-encoding and comparing
// refuses other encodings of the same key, so one key cannot be enrolled twice under two
// spellings.
func ParsePublicKey(der []byte) (*ecdsa.PublicKey, error) {
	if len(der) == 0 {
		return nil, errors.New("public_key is empty")
	}
	key, err := x509.ParsePKIXPublicKey(der)
	if err != nil {
		return nil, errors.New("public_key is not a SubjectPublicKeyInfo")
	}
	pub, ok := key.(*ecdsa.PublicKey)
	if !ok || pub.Curve != elliptic.P256() {
		return nil, errors.New("public_key is not an ECDSA P-256 key")
	}
	canonical, err := x509.MarshalPKIXPublicKey(pub)
	if err != nil || !bytes.Equal(canonical, der) {
		return nil, errors.New("public_key is not in canonical DER form")
	}
	return pub, nil
}
