package service

import (
	"crypto/hmac"
	"crypto/sha1" //nolint:gosec // the algorithm under test is HMAC-SHA1
	"encoding/base64"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestICEServersCredential(t *testing.T) {
	now := time.Unix(1_800_000_000, 0)
	id := uuid.Must(uuid.NewV7())
	cfg := TURNConfig{
		Secret: []byte("static-auth-secret"), TTL: 10 * time.Minute,
		TURNURLs: []string{"turn:turn.example.com:3478?transport=udp"}, STUNURLs: []string{"stun:turn.example.com:3478"},
	}
	got := cfg.ICEServers(id, now)
	if len(got) != 2 || got[0].Username != "" || got[0].URLs[0] != "stun:turn.example.com:3478" {
		t.Fatalf("servers: %+v", got)
	}
	turn := got[1]
	wantName := strconv.FormatInt(now.Add(10*time.Minute).Unix(), 10) + ":" + id.String()
	if turn.Username != wantName {
		t.Fatalf("username %q, want %q", turn.Username, wantName)
	}
	mac := hmac.New(sha1.New, cfg.Secret)
	mac.Write([]byte(wantName))
	if want := base64.StdEncoding.EncodeToString(mac.Sum(nil)); turn.Credential != want {
		t.Fatalf("credential %q, want %q", turn.Credential, want)
	}
	if !strings.Contains(turn.Username, id.String()) {
		t.Fatal("the credential is not tied to the session")
	}
}

func TestICEServersWithoutTURN(t *testing.T) {
	got := TURNConfig{STUNURLs: []string{"stun:a:3478"}}.ICEServers(uuid.New(), time.Now())
	if len(got) != 1 || got[0].Username != "" {
		t.Fatalf("%+v", got)
	}
	if got := (TURNConfig{}).ICEServers(uuid.New(), time.Now()); len(got) != 0 {
		t.Fatalf("%+v", got)
	}
}
