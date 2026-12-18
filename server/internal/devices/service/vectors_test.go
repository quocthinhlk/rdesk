package service

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"flag"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// The vectors are shared with the Swift agent (P14): both sides must accept the valid ones and
// reject the invalid ones. Regenerate only when the scheme changes:
//
//	go test ./internal/devices/service -run TestP256Vectors -update-vectors
var updateVectors = flag.Bool("update-vectors", false, "rewrite testdata/p256_vectors.json")

const vectorsPath = "../../../testdata/p256_vectors.json"

type sigVector struct {
	Name      string `json:"name"`
	PublicKey string `json:"public_key_spki_b64"`
	NonceHex  string `json:"nonce_hex"`
	DeviceID  string `json:"device_id"`
	// MessageHex is the exact byte string that was signed (or, for an invalid vector, that the
	// verifier must check the signature against).
	MessageHex string `json:"message_hex"`
	Signature  string `json:"signature_der_b64"`
	Valid      bool   `json:"valid"`
	Note       string `json:"note"`
}

type keyVector struct {
	Name      string `json:"name"`
	PublicKey string `json:"public_key_b64"`
	Valid     bool   `json:"valid"`
	Note      string `json:"note"`
}

type vectorFile struct {
	Description string      `json:"description"`
	Algorithm   string      `json:"algorithm"`
	Context     string      `json:"context"`
	Message     string      `json:"message"`
	Signatures  []sigVector `json:"signature_vectors"`
	Keys        []keyVector `json:"public_key_vectors"`
}

func b64(b []byte) string { return base64.StdEncoding.EncodeToString(b) }

func newKey(t *testing.T) (*ecdsa.PrivateKey, []byte) {
	t.Helper()
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der, err := x509.MarshalPKIXPublicKey(&k.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	return k, der
}

func sign(t *testing.T, k *ecdsa.PrivateKey, msg []byte) []byte {
	t.Helper()
	sum := sha256.Sum256(msg)
	sig, err := ecdsa.SignASN1(rand.Reader, k, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	return sig
}

func randomNonce(t *testing.T) []byte {
	t.Helper()
	n := make([]byte, NonceBytes)
	if _, err := rand.Read(n); err != nil {
		t.Fatal(err)
	}
	return n
}

func generateVectors(t *testing.T) vectorFile {
	t.Helper()
	f := vectorFile{
		Description: "ECDSA P-256 challenge-response of RDesk agents (ADR-0004, docs/PROTOCOL.md 2.2). " +
			"Verify signature_der_b64 over message_hex with SHA-256 under public_key_spki_b64. " +
			"message = UTF-8(context) || nonce || UTF-8(device_id).",
		Algorithm: "ecdsa-p256-sha256, signature in ASN.1 DER",
		Context:   AuthContext,
		Message:   "context || nonce(32 bytes) || device_id (lowercase, hyphenated UUID text)",
	}
	add := func(name string, pub []byte, nonce []byte, deviceID string, msg, sig []byte, valid bool, note string) {
		f.Signatures = append(f.Signatures, sigVector{
			Name: name, PublicKey: b64(pub), NonceHex: hex.EncodeToString(nonce), DeviceID: deviceID,
			MessageHex: hex.EncodeToString(msg), Signature: b64(sig), Valid: valid, Note: note,
		})
	}
	msgFor := func(nonce []byte, id string) []byte { return append(append([]byte(AuthContext), nonce...), id...) }

	// Valid.
	for _, name := range []string{"valid-1", "valid-2", "valid-3"} {
		k, pub := newKey(t)
		id, nonce := uuid.Must(uuid.NewV7()), randomNonce(t)
		msg := SignedMessage(nonce, id)
		add(name, pub, nonce, id.String(), msg, sign(t, k, msg), true, "A correct answer to a challenge.")
	}

	// Invalid, all derived from one good exchange.
	k, pub := newKey(t)
	id, nonce := uuid.Must(uuid.NewV7()), randomNonce(t)
	msg := SignedMessage(nonce, id)
	good := sign(t, k, msg)

	flipped := append([]byte(nil), good...)
	flipped[len(flipped)-1] ^= 0x01
	add("invalid-flipped-bit", pub, nonce, id.String(), msg, flipped, false, "One bit of s changed.")

	add("invalid-truncated", pub, nonce, id.String(), msg, good[:len(good)-4], false, "DER cut short.")
	add("invalid-trailing-bytes", pub, nonce, id.String(), msg, append(append([]byte(nil), good...), 0x00), false,
		"Valid DER followed by an extra byte.")
	add("invalid-empty", pub, nonce, id.String(), msg, nil, false, "Empty signature.")

	// Raw r||s (what some libraries emit) instead of DER.
	var r, s [32]byte
	sum := sha256.Sum256(msg)
	rr, ss, err := ecdsa.Sign(rand.Reader, k, sum[:])
	if err != nil {
		t.Fatal(err)
	}
	rr.FillBytes(r[:])
	ss.FillBytes(s[:])
	add("invalid-raw-r-s", pub, nonce, id.String(), msg, append(r[:], s[:]...), false, "64-byte r||s, not DER.")

	// The signature is fine for the message it covers, but the message is not the right one.
	otherNonce := randomNonce(t)
	otherMsg := msgFor(otherNonce, id.String())
	add("invalid-other-nonce", pub, nonce, id.String(), msg, sign(t, k, otherMsg), false,
		"Signed a different nonce than the one in the challenge.")
	otherID := uuid.Must(uuid.NewV7())
	add("invalid-other-device", pub, nonce, id.String(), msg, sign(t, k, msgFor(nonce, otherID.String())), false,
		"Signed another device_id.")
	oldCtx := append(append([]byte("rdesk-agent-auth-v0"), nonce...), id.String()...)
	add("invalid-other-context", pub, nonce, id.String(), msg, sign(t, k, oldCtx), false,
		"Signed with another context string.")
	noCtx := append(append([]byte(nil), nonce...), id.String()...)
	add("invalid-no-context", pub, nonce, id.String(), msg, sign(t, k, noCtx), false, "Context string left out.")
	upper := strings.ToUpper(id.String())
	add("invalid-uppercase-device-id", pub, nonce, upper, msgFor(nonce, upper), good, false,
		"device_id must be signed in lowercase; this message uses uppercase, so the lowercase signature fails.")
	_, otherPub := newKey(t)
	add("invalid-other-key", otherPub, nonce, id.String(), msg, good, false, "Verified under a different public key.")

	// Public keys the server must refuse at enrollment.
	pubVec := func(name string, der []byte, valid bool, note string) {
		f.Keys = append(f.Keys, keyVector{Name: name, PublicKey: b64(der), Valid: valid, Note: note})
	}
	pubVec("valid-p256-spki", pub, true, "SubjectPublicKeyInfo, DER, P-256.")
	k384, err := ecdsa.GenerateKey(elliptic.P384(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	der384, _ := x509.MarshalPKIXPublicKey(&k384.PublicKey)
	pubVec("invalid-p384", der384, false, "Right type, wrong curve.")
	rk, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	derRSA, _ := x509.MarshalPKIXPublicKey(&rk.PublicKey)
	pubVec("invalid-rsa", derRSA, false, "Not an EC key.")
	raw := elliptic.Marshal(elliptic.P256(), k.PublicKey.X, k.PublicKey.Y) //nolint:staticcheck // the raw point is the test input
	pubVec("invalid-raw-point", raw, false, "The 65-byte X9.63 point without the SPKI wrapper.")
	pubVec("invalid-truncated", pub[:len(pub)-1], false, "SPKI cut short.")
	pubVec("invalid-trailing-bytes", append(append([]byte(nil), pub...), 0x00), false, "SPKI followed by an extra byte.")
	pubVec("invalid-empty", nil, false, "Empty.")
	return f
}

func TestP256Vectors(t *testing.T) {
	if *updateVectors {
		b, err := json.MarshalIndent(generateVectors(t), "", "  ")
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(vectorsPath, append(b, '\n'), 0o644); err != nil { //nolint:gosec // test data, not secret
			t.Fatal(err)
		}
	}
	raw, err := os.ReadFile(vectorsPath)
	if err != nil {
		t.Fatalf("%v (run with -update-vectors to create it)", err)
	}
	var f vectorFile
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	if f.Context != AuthContext {
		t.Fatalf("context %q, code has %q", f.Context, AuthContext)
	}
	var valid, invalid int
	for _, v := range f.Signatures {
		t.Run(v.Name, func(t *testing.T) {
			pubDER := mustB64(t, v.PublicKey)
			sig := mustB64(t, v.Signature)
			nonce, err := hex.DecodeString(v.NonceHex)
			if err != nil {
				t.Fatal(err)
			}
			msg, err := hex.DecodeString(v.MessageHex)
			if err != nil {
				t.Fatal(err)
			}

			// The primitive, as the Swift side runs it: key, message, signature.
			pub, err := ParsePublicKey(pubDER)
			if err != nil {
				t.Fatal(err)
			}
			sum := sha256.Sum256(msg)
			if got := ecdsa.VerifyASN1(pub, sum[:], sig); got != v.Valid {
				t.Fatalf("VerifyASN1 = %v, want %v", got, v.Valid)
			}

			// The service path, wherever the device_id is in canonical form.
			if id, err := uuid.Parse(v.DeviceID); err == nil && id.String() == v.DeviceID {
				if v.Valid && string(msg) != string(SignedMessage(nonce, id)) {
					t.Fatal("valid vector: message_hex is not SignedMessage")
				}
				if got := VerifySignature(pubDER, nonce, id, sig); got != v.Valid {
					t.Fatalf("VerifySignature = %v, want %v", got, v.Valid)
				}
			}
		})
		if v.Valid {
			valid++
		} else {
			invalid++
		}
	}
	if valid < 3 || invalid < 8 {
		t.Fatalf("vector file has %d valid and %d invalid signature vectors; too few", valid, invalid)
	}
	for _, v := range f.Keys {
		t.Run("key-"+v.Name, func(t *testing.T) {
			_, err := ParsePublicKey(mustB64(t, v.PublicKey))
			if (err == nil) != v.Valid {
				t.Fatalf("ParsePublicKey err = %v, want valid=%v", err, v.Valid)
			}
		})
	}
}

func mustB64(t *testing.T, s string) []byte {
	t.Helper()
	b, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		t.Fatal(err)
	}
	return b
}
