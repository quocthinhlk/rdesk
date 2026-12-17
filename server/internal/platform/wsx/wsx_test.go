package wsx_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"github.com/quocthinhlk/rdesk/server/internal/platform/wsx"
)

func TestCheckOrigin(t *testing.T) {
	public, _ := url.Parse("https://rdesk.example.com")
	cases := []struct {
		origin  string
		require bool
		ok      bool
	}{
		{"https://rdesk.example.com", true, true},
		{"", false, true},
		{"", true, false},
		{"http://rdesk.example.com", false, false},
		{"https://evil.example.com", false, false},
		{"https://rdesk.example.com.evil.com", false, false},
		{"null", false, false},
	}
	for _, tc := range cases {
		r := httptest.NewRequest(http.MethodGet, "/v1/viewer/ws", nil)
		if tc.origin != "" {
			r.Header.Set("Origin", tc.origin)
		}
		if err := wsx.CheckOrigin(r, public, tc.require); (err == nil) != tc.ok {
			t.Errorf("origin %q require=%v: err=%v", tc.origin, tc.require, err)
		}
	}
}

func TestAcceptLimitsAndOrigin(t *testing.T) {
	var public *url.URL
	done := make(chan error, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := wsx.Accept(w, r, wsx.AcceptOptions{PublicOrigin: public, RequireOrigin: true})
		if err != nil {
			return
		}
		_, _, err = conn.Read(r.Context())
		done <- err
	}))
	defer srv.Close()
	public, _ = url.Parse(srv.URL)
	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, res, err := websocket.Dial(ctx, wsURL, &websocket.DialOptions{HTTPHeader: http.Header{"Origin": {"https://evil.example.com"}}})
	if res != nil {
		_ = res.Body.Close()
	}
	if err == nil || res == nil || res.StatusCode != http.StatusForbidden {
		t.Fatalf("foreign origin accepted: %v", err)
	}

	conn, res, err := websocket.Dial(ctx, wsURL, &websocket.DialOptions{HTTPHeader: http.Header{"Origin": {srv.URL}}})
	if err != nil {
		t.Fatal(err)
	}
	if res.Body != nil {
		_ = res.Body.Close()
	}
	defer func() { _ = conn.CloseNow() }()
	_ = conn.Write(ctx, websocket.MessageBinary, make([]byte, wsx.MaxMessageBytes+1))
	select {
	case err := <-done:
		if err == nil || !strings.Contains(err.Error(), "message too big") {
			t.Fatalf("oversized message: %v", err)
		}
	case <-ctx.Done():
		t.Fatal("server did not reject the oversized message")
	}
}
