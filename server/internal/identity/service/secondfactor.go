package service

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base32"
	"fmt"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/hotp"
)

// TOTP parameters (RFC 6238): SHA-1, 6 digits, 30-second steps, one step of drift either way.
const (
	totpPeriod     = 30
	totpSkew       = 1
	totpSecretSize = 20
)

// RecoveryCodeCount is the number of recovery codes issued at once.
const RecoveryCodeCount = 10

var (
	b32         = base32.StdEncoding.WithPadding(base32.NoPadding)
	totpPattern = regexp.MustCompile(`^[0-9]{6}$`)
	// 16 base32 characters = 80 bits, so an unsalted SHA-256 cannot be brute-forced from a dump.
	recoveryPattern = regexp.MustCompile(`^[a-z2-7]{16}$`)
)

var hotpOpts = hotp.ValidateOpts{Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1}

func totpStep(t time.Time) int64 { return t.Unix() / totpPeriod }

// matchTOTP returns the step whose code equals code, within the allowed drift.
func matchTOTP(secret []byte, code string, now time.Time) (step int64, ok bool) {
	if !totpPattern.MatchString(code) {
		return 0, false
	}
	enc := b32.EncodeToString(secret)
	cur := totpStep(now)
	for s := cur - totpSkew; s <= cur+totpSkew; s++ {
		want, err := hotp.GenerateCodeCustom(enc, uint64(s), hotpOpts) //nolint:gosec // steps are positive
		if err == nil && subtle.ConstantTimeCompare([]byte(want), []byte(code)) == 1 {
			return s, true
		}
	}
	return 0, false
}

// TOTPCode returns the code for secret at t. Used by the CLI and tests.
func TOTPCode(secret []byte, t time.Time) string {
	code, _ := hotp.GenerateCodeCustom(b32.EncodeToString(secret), uint64(totpStep(t)), hotpOpts) //nolint:gosec // steps are positive
	return code
}

// normalizeRecoveryCode accepts any case, dashes and spaces.
func normalizeRecoveryCode(code string) (string, bool) {
	c := strings.ToLower(strings.NewReplacer("-", "", " ", "").Replace(code))
	return c, recoveryPattern.MatchString(c)
}

func hashRecoveryCode(normalized string) []byte {
	sum := sha256.Sum256([]byte(normalized))
	return sum[:]
}

func newRecoveryCodes() (codes []string, hashes [][]byte) {
	for range RecoveryCodeCount {
		b := make([]byte, 10)
		_, _ = rand.Read(b)
		c := strings.ToLower(b32.EncodeToString(b))
		codes = append(codes, c[0:4]+"-"+c[4:8]+"-"+c[8:12]+"-"+c[12:16])
		hashes = append(hashes, hashRecoveryCode(c))
	}
	return codes, hashes
}

// Enrollment is a TOTP secret and recovery codes shown to the user once and not yet stored.
type Enrollment struct {
	// Account is the username, shown as the label in the authenticator app.
	Account       string
	Secret        []byte
	RecoveryCodes []string
	recoveryHash  [][]byte
}

// NewEnrollment prepares TOTP for the account (a username). secret is nil for a random one; a fixed secret is only
// for tests and RDESK_ENV=dev (the CLI enforces that).
func NewEnrollment(account string, secret []byte) (*Enrollment, error) {
	if secret == nil {
		secret = make([]byte, totpSecretSize)
		_, _ = rand.Read(secret)
	}
	if len(secret) < 10 {
		return nil, fmt.Errorf("identity: TOTP secret must be at least 80 bits")
	}
	codes, hashes := newRecoveryCodes()
	return &Enrollment{Account: account, Secret: secret, RecoveryCodes: codes, recoveryHash: hashes}, nil
}

// ParseTOTPSecret decodes a base32 secret, as authenticator apps show it.
func ParseTOTPSecret(s string) ([]byte, error) {
	b, err := b32.DecodeString(strings.ToUpper(strings.TrimRight(strings.ReplaceAll(s, " ", ""), "=")))
	if err != nil {
		return nil, fmt.Errorf("identity: TOTP secret is not base32: %w", err)
	}
	return b, nil
}

// SecretBase32 is the secret as authenticator apps expect it.
func (e *Enrollment) SecretBase32() string { return b32.EncodeToString(e.Secret) }

// URI is the otpauth:// URI for authenticator apps.
func (e *Enrollment) URI(issuer string) string {
	label := url.PathEscape(issuer + ":" + e.Account)
	q := url.Values{}
	q.Set("secret", e.SecretBase32())
	q.Set("issuer", issuer)
	q.Set("algorithm", "SHA1")
	q.Set("digits", "6")
	q.Set("period", fmt.Sprint(totpPeriod))
	return "otpauth://totp/" + label + "?" + q.Encode()
}

// Check reports whether code is valid for the new secret now; the CLI asks for one before storing.
func (e *Enrollment) Check(code string, now time.Time) bool {
	_, ok := matchTOTP(e.Secret, strings.TrimSpace(code), now)
	return ok
}
