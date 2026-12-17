package main

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func dialSignal(t *testing.T, ctx context.Context, base, query string) (*websocket.Conn, error) {
	t.Helper()
	conn, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(base, "http")+"/signal?"+query, nil)
	if err == nil {
		t.Cleanup(func() { conn.CloseNow() })
	}
	return conn, err
}

func expect(t *testing.T, ctx context.Context, conn *websocket.Conn, want string) {
	t.Helper()
	_, data, err := conn.Read(ctx)
	if err != nil || string(data) != want {
		t.Fatalf("got %q, %v; want %q", data, err, want)
	}
}

func TestSignalRelay(t *testing.T) {
	srv := newTestServer(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	q := "room=a&key=" + testKey + "&role="

	agent, err := dialSignal(t, ctx, srv.URL, q+"agent")
	if err != nil {
		t.Fatal(err)
	}
	other, err := dialSignal(t, ctx, srv.URL, "room=b&key="+testKey+"&role=viewer")
	if err != nil {
		t.Fatal(err)
	}
	viewer, err := dialSignal(t, ctx, srv.URL, q+"viewer")
	if err != nil {
		t.Fatal(err)
	}
	expect(t, ctx, agent, `{"type":"peer-joined"}`)
	expect(t, ctx, viewer, `{"type":"peer-joined"}`)

	offer := `{"type":"offer","sdp":"x"}`
	if err := agent.Write(ctx, websocket.MessageText, []byte(offer)); err != nil {
		t.Fatal(err)
	}
	expect(t, ctx, viewer, offer)

	// A second viewer takes over, and the agent hears about it.
	viewer2, err := dialSignal(t, ctx, srv.URL, q+"viewer")
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := viewer.Read(ctx); websocket.CloseStatus(err) != closeReplaced {
		t.Fatalf("old viewer: got %v, want close 4409", err)
	}
	expect(t, ctx, agent, `{"type":"peer-joined"}`)
	expect(t, ctx, viewer2, `{"type":"peer-joined"}`)

	// Closing the agent is reported, and an unknown message type is refused.
	agent.Close(websocket.StatusNormalClosure, "")
	expect(t, ctx, viewer2, `{"type":"peer-left"}`)
	if err := viewer2.Write(ctx, websocket.MessageText, []byte(`{"type":"shell"}`)); err != nil {
		t.Fatal(err)
	}
	if _, _, err := viewer2.Read(ctx); websocket.CloseStatus(err) != 4400 {
		t.Fatalf("got %v, want close 4400", err)
	}

	// Room b saw none of it.
	short, stop := context.WithTimeout(ctx, 100*time.Millisecond)
	defer stop()
	if _, data, err := other.Read(short); err == nil {
		t.Fatalf("message leaked into another room: %q", data)
	}
}

func TestSignalRejects(t *testing.T) {
	srv := newTestServer(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for _, q := range []string{
		"room=a&role=agent&key=wrong",
		"room=a&role=admin&key=" + testKey,
		"room=../x&role=agent&key=" + testKey,
	} {
		if _, err := dialSignal(t, ctx, srv.URL, q); err == nil {
			t.Errorf("%s was accepted", q)
		}
	}
}
