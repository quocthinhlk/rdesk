package fakeagent

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"
)

const (
	authContext = "rdesk-agent-auth-v1"
	keyFile     = "key.der"
	deviceFile  = "device.json"
)

// identity is the device key and the id the server gave it.
type identity struct {
	key      *ecdsa.PrivateKey
	DeviceID uuid.UUID `json:"device_id"`
	Status   string    `json:"status"`
}

// loadKey returns the key in dir, generating it on first use.
func loadKey(dir string) (*ecdsa.PrivateKey, error) {
	path := filepath.Join(dir, keyFile)
	raw, err := os.ReadFile(path) //nolint:gosec // path is the state directory chosen by the operator
	if err == nil {
		k, err := x509.ParseECPrivateKey(raw)
		if err != nil {
			return nil, fmt.Errorf("parse %s: %w", path, err)
		}
		return k, nil
	}
	if !errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("generate key: %w", err)
	}
	der, err := x509.MarshalECPrivateKey(k)
	if err != nil {
		return nil, fmt.Errorf("marshal key: %w", err)
	}
	if err := os.WriteFile(path, der, 0o600); err != nil {
		return nil, fmt.Errorf("write %s: %w", path, err)
	}
	return k, nil
}

// signedMessage is what the agent signs: context || nonce || device_id (lowercase, hyphenated).
func signedMessage(nonce []byte, id uuid.UUID) []byte {
	var b bytes.Buffer
	b.WriteString(authContext)
	b.Write(nonce)
	b.WriteString(id.String())
	return b.Bytes()
}

// sign returns the ASN.1 DER signature of the challenge.
func (i *identity) sign(nonce []byte) ([]byte, error) {
	sum := sha256.Sum256(signedMessage(nonce, i.DeviceID))
	sig, err := ecdsa.SignASN1(rand.Reader, i.key, sum[:])
	if err != nil {
		return nil, fmt.Errorf("sign: %w", err)
	}
	return sig, nil
}

// problem is an RFC 9457 error body.
type problem struct {
	Code   string `json:"code"`
	Title  string `json:"title"`
	Status int    `json:"status"`
}

func (p problem) Error() string {
	return fmt.Sprintf("server answered %d %s (%s)", p.Status, p.Code, p.Title)
}

func (a *Agent) post(ctx context.Context, path string, body, out any) error {
	raw, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("encode request: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, strings.TrimRight(a.cfg.Server, "/")+path, bytes.NewReader(raw))
	if err != nil {
		return fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-RDesk-Request", "1")
	res, err := a.http.Do(req)
	if err != nil {
		return fmt.Errorf("POST %s: %w", path, err)
	}
	defer func() { _ = res.Body.Close() }()
	data, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		p := problem{Status: res.StatusCode}
		_ = json.Unmarshal(data, &p)
		return p
	}
	if out != nil {
		if err := json.Unmarshal(data, out); err != nil {
			return fmt.Errorf("decode response: %w", err)
		}
	}
	return nil
}

// ensureIdentity loads the saved device, or enrolls with the token on the first run.
func (a *Agent) ensureIdentity(ctx context.Context) (*identity, error) {
	if err := os.MkdirAll(a.cfg.StateDir, 0o700); err != nil {
		return nil, fmt.Errorf("create state dir: %w", err)
	}
	key, err := loadKey(a.cfg.StateDir)
	if err != nil {
		return nil, err
	}
	path := filepath.Join(a.cfg.StateDir, deviceFile)
	if raw, err := os.ReadFile(path); err == nil { //nolint:gosec // state directory
		id := &identity{key: key}
		if err := json.Unmarshal(raw, id); err != nil {
			return nil, fmt.Errorf("parse %s: %w", path, err)
		}
		return id, nil
	}
	if a.cfg.Token == "" {
		return nil, errors.New("not enrolled yet: pass --token")
	}
	var prev struct {
		OrgName string `json:"org_name"`
	}
	if err := a.post(ctx, "/v1/agent/enroll/preview", map[string]string{"token": a.cfg.Token}, &prev); err != nil {
		return nil, fmt.Errorf("preview enrollment: %w", err)
	}
	spki, err := x509.MarshalPKIXPublicKey(&key.PublicKey)
	if err != nil {
		return nil, fmt.Errorf("marshal public key: %w", err)
	}
	var res struct {
		DeviceID uuid.UUID `json:"device_id"`
		Status   string    `json:"status"`
	}
	err = a.post(ctx, "/v1/agent/enroll", map[string]string{
		"token": a.cfg.Token, "public_key": base64.StdEncoding.EncodeToString(spki), "key_alg": "ecdsa-p256",
		"device_name": a.cfg.DeviceName, "platform": "macos", "os_version": "26.0 (fakeagent)", "agent_version": AgentVersion,
	}, &res)
	if err != nil {
		return nil, fmt.Errorf("enroll: %w", err)
	}
	id := &identity{key: key, DeviceID: res.DeviceID, Status: res.Status}
	raw, _ := json.Marshal(id)
	if err := os.WriteFile(path, raw, 0o600); err != nil {
		return nil, fmt.Errorf("write %s: %w", path, err)
	}
	a.log.InfoContext(ctx, "enrolled", "device_id", id.DeviceID, "status", id.Status)
	return id, nil
}
