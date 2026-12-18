package service

import (
	"crypto/hmac"
	"crypto/sha1" //nolint:gosec // coturn's REST API credentials are defined as HMAC-SHA1 (ADR-0011)
	"encoding/base64"
	"strconv"
	"time"

	"github.com/google/uuid"
)

// IceServer has the shape of the browser's RTCIceServer.
type IceServer struct {
	URLs       []string
	Username   string
	Credential string
}

// TURNConfig describes the STUN and TURN servers handed to both sides of a session.
type TURNConfig struct {
	// Secret is coturn's static-auth-secret. Empty means no TURN.
	Secret   []byte
	TURNURLs []string
	STUNURLs []string
	TTL      time.Duration
}

// ICEServers returns the servers for one session. The TURN username is "<expiry>:<session_id>" and
// the credential is base64(HMAC-SHA1(secret, username)), so coturn needs no user database and the
// part after the timestamp is per session (ADR-0011).
func (t TURNConfig) ICEServers(sessionID uuid.UUID, now time.Time) []IceServer {
	var out []IceServer
	if len(t.STUNURLs) > 0 {
		out = append(out, IceServer{URLs: append([]string(nil), t.STUNURLs...)})
	}
	if len(t.Secret) > 0 && len(t.TURNURLs) > 0 {
		username := strconv.FormatInt(now.Add(t.TTL).Unix(), 10) + ":" + sessionID.String()
		mac := hmac.New(sha1.New, t.Secret)
		mac.Write([]byte(username))
		out = append(out, IceServer{
			URLs: append([]string(nil), t.TURNURLs...), Username: username,
			Credential: base64.StdEncoding.EncodeToString(mac.Sum(nil)),
		})
	}
	return out
}
