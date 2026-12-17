package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

const testKey = "0123456789abcdef" // gitleaks:allow (test fixture, not a secret)

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	h, err := newHandler(config{
		turnDomain: "turn.test", turnSecret: "north-secret-value", spikeKey: testKey,
	}, func() time.Time { return time.Unix(1_700_000_000, 0) })
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	return srv
}

func TestTurnCredentialKnownVector(t *testing.T) {
	// printf '1700000600:spike' | openssl dgst -sha1 -hmac north-secret-value -binary | base64
	const want = "9BPHBktL1uTL/gueRg07KV8vFps="
	user, cred := turnCredential("north-secret-value", time.Unix(1_700_000_600, 0))
	if user != "1700000600:spike" || cred != want {
		t.Fatalf("got %q %q, want credential %q", user, cred, want)
	}
}

func TestCreds(t *testing.T) {
	srv := newTestServer(t)
	for _, query := range []string{"", "?key=", "?key=wrong"} {
		res, err := http.Get(srv.URL + "/creds" + query)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != http.StatusForbidden {
			t.Errorf("%q: got %d, want 403", query, res.StatusCode)
		}
	}

	res, err := http.Get(srv.URL + "/creds?key=" + testKey)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var got credsResponse
	if err := json.NewDecoder(res.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got.Username != "1700000600:spike" || got.TTLSeconds != 600 {
		t.Errorf("unexpected response: %+v", got)
	}
}

func TestWebSocketEchoAndOrigin(t *testing.T) {
	srv := newTestServer(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	url := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"

	conn, _, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.CloseNow()
	if err := conn.Write(ctx, websocket.MessageText, []byte("7")); err != nil {
		t.Fatal(err)
	}
	if _, data, err := conn.Read(ctx); err != nil || string(data) != "7" {
		t.Fatalf("got %q, %v", data, err)
	}

	_, _, err = websocket.Dial(ctx, url, &websocket.DialOptions{
		HTTPHeader: http.Header{"Origin": {"https://evil.example"}},
	})
	if err == nil {
		t.Fatal("cross-origin upgrade was accepted")
	}
}
