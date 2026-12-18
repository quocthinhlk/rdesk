// Package crypto holds the primitives for tokens and stored secrets.
package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"math/big"
)

// TokenBytes is the entropy of every generated token.
const TokenBytes = 32

// NewToken returns prefix + 32 random bytes in unpadded base64url, and its SHA-256.
// Only the hash is stored (CLAUDE.md §5).
func NewToken(prefix string) (token string, hash []byte) {
	b := make([]byte, TokenBytes)
	_, _ = rand.Read(b) // never fails since Go 1.24
	token = prefix + base64.RawURLEncoding.EncodeToString(b)
	return token, HashToken(token)
}

// HashToken returns the SHA-256 of a token. Tokens carry 256 bits of entropy, so a fast hash is
// enough; passwords use Argon2id instead.
func HashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

// Equal compares in constant time.
func Equal(a, b []byte) bool { return subtle.ConstantTimeCompare(a, b) == 1 }

// ErrDecrypt means the ciphertext was altered, truncated, or sealed with another key.
var ErrDecrypt = errors.New("crypto: cannot decrypt")

// Sealer encrypts small secrets with AES-256-GCM. Output is nonce || ciphertext || tag.
type Sealer struct {
	aead cipher.AEAD
}

// NewSealer takes the 32-byte RDESK_DATA_KEY.
func NewSealer(key []byte) (*Sealer, error) {
	if len(key) != 32 {
		return nil, fmt.Errorf("crypto: key must be 32 bytes, got %d", len(key))
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, fmt.Errorf("crypto: %w", err)
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return nil, fmt.Errorf("crypto: %w", err)
	}
	return &Sealer{aead: aead}, nil
}

// Seal encrypts plaintext. aad binds the ciphertext to its context (for example the user ID), so
// a value copied to another row does not decrypt.
func (s *Sealer) Seal(plaintext, aad []byte) []byte {
	nonce := make([]byte, s.aead.NonceSize())
	_, _ = rand.Read(nonce)
	return s.aead.Seal(nonce, nonce, plaintext, aad)
}

// Open decrypts what Seal produced with the same aad.
func (s *Sealer) Open(sealed, aad []byte) ([]byte, error) {
	n := s.aead.NonceSize()
	if len(sealed) < n+s.aead.Overhead() {
		return nil, ErrDecrypt
	}
	plaintext, err := s.aead.Open(nil, sealed[:n], sealed[n:], aad)
	if err != nil {
		return nil, ErrDecrypt
	}
	return plaintext, nil
}

const base62Alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

// base62Len is the number of digits that hold 32 bytes: 62^43 > 2^256.
const base62Len = 43

// NewBase62Token returns prefix + the 32 random bytes in base62, always base62Len characters, and
// its SHA-256. It suits tokens a person types or reads aloud, as base64url has "-" and "_".
func NewBase62Token(prefix string) (token string, hash []byte) {
	b := make([]byte, TokenBytes)
	_, _ = rand.Read(b) // never fails since Go 1.24
	n := new(big.Int).SetBytes(b)
	digits := make([]byte, base62Len)
	for i := range digits {
		digits[i] = '0'
	}
	base, rem := big.NewInt(62), new(big.Int)
	for i := base62Len - 1; n.Sign() > 0; i-- {
		n.DivMod(n, base, rem)
		digits[i] = base62Alphabet[rem.Int64()]
	}
	token = prefix + string(digits)
	return token, HashToken(token)
}
