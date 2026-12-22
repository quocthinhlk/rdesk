package service

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
)

const hnBody = `{"hits":[
 {"objectID":"1","title":"  Show HN: a tiny compiler ","url":"https://www.example.com/compiler","author":"ada","points":120,"num_comments":40,"created_at_i":1766000000},
 {"objectID":"2","title":"Ask HN: how do you learn?","url":null,"author":"bob","points":50,"num_comments":90,"created_at_i":1766000100},
 {"objectID":"3","title":"bad link","url":"javascript:alert(1)","points":1,"created_at_i":1},
 {"objectID":"x","title":"bad id","url":"https://example.com","points":1,"created_at_i":1},
 {"objectID":"4","title":"","url":"https://example.com","points":1,"created_at_i":1}
]}`

const devBody = `[{"title":"Rust ownership, explained","url":"https://dev.to/carol/rust-ownership","published_at":"2026-12-20T08:00:00Z","public_reactions_count":300,"comments_count":12,"user":{"name":"Carol"}}]`

func sources(t *testing.T, hnStatus int) (*httptest.Server, Config) {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("/hn", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("User-Agent") != userAgent {
			t.Errorf("User-Agent = %q", r.Header.Get("User-Agent"))
		}
		w.WriteHeader(hnStatus)
		_, _ = io.WriteString(w, hnBody)
	})
	mux.HandleFunc("/dev", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, devBody) })
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv, Config{HackerNewsURL: srv.URL + "/hn", DevToURL: srv.URL + "/dev"}
}

func newService(cfg Config, clk clock.Clock) *Service {
	return New(cfg, nil, clk, slog.New(slog.DiscardHandler))
}

func TestRefreshReadsBothSourcesAndCleansThem(t *testing.T) {
	_, cfg := sources(t, http.StatusOK)
	clk := clock.NewFake(time.Date(2026, 12, 22, 10, 0, 0, 0, time.UTC))
	s := newService(cfg, clk)
	if items, at := s.List(); len(items) != 0 || !at.IsZero() {
		t.Fatalf("before refresh: %d items at %v", len(items), at)
	}
	s.Refresh(context.Background())
	items, at := s.List()
	if !at.Equal(clk.Now()) {
		t.Errorf("updated = %v", at)
	}
	if len(items) != 3 {
		t.Fatalf("got %d items: %+v", len(items), items)
	}
	first := items[0]
	if first.Title != "Show HN: a tiny compiler" || first.Site != "example.com" || first.Score != 120 ||
		first.DiscussionURL != "https://news.ycombinator.com/item?id=1" || first.Source != SourceHackerNews {
		t.Errorf("first = %+v", first)
	}
	// A story without a link points at its discussion.
	if items[1].URL != "https://news.ycombinator.com/item?id=2" || items[1].Site != "news.ycombinator.com" {
		t.Errorf("ask = %+v", items[1])
	}
	if items[2].Source != SourceDevTo || items[2].Author != "Carol" || items[2].Score != 300 {
		t.Errorf("dev = %+v", items[2])
	}
}

func TestAFailingSourceKeepsItsLastHeadlines(t *testing.T) {
	_, cfg := sources(t, http.StatusOK)
	s := newService(cfg, clock.Real{})
	s.Refresh(context.Background())
	_, broken := sources(t, http.StatusBadGateway)
	s.cfg.HackerNewsURL = broken.HackerNewsURL
	s.Refresh(context.Background())
	if items, _ := s.List(); len(items) != 3 {
		t.Fatalf("got %d items after a failed refresh", len(items))
	}
}

func TestNoSourcesMeansNoWork(t *testing.T) {
	s := newService(Config{}, clock.Real{})
	done := make(chan struct{})
	go func() {
		s.Run(context.Background())
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run kept going without sources")
	}
}

func TestDefaultConfigTurnsSourcesOff(t *testing.T) {
	cfg := DefaultConfig(&config.Config{NewsHackerNewsURL: "OFF", NewsDevToURL: "https://dev.to/api/articles"})
	if cfg.HackerNewsURL != "" || cfg.DevToURL != "https://dev.to/api/articles" {
		t.Fatalf("cfg = %+v", cfg)
	}
}
