// Package service keeps technology headlines from public sources in memory for the landing page.
// The server fetches them on a timer; browsers only ever read the cached list.
package service

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/config"
)

// Source names, as the API spells them.
const (
	SourceHackerNews = "hackernews"
	SourceDevTo      = "devto"
)

const (
	maxTitle    = 300
	maxBody     = 2 << 20
	userAgent   = "selflearning-news/1.0"
	perSource   = 30
	httpTimeout = 10 * time.Second
)

// Item is one headline.
type Item struct {
	Title         string
	URL           string
	Source        string
	Site          string
	Author        string
	DiscussionURL string
	PublishedAt   time.Time
	Score         int
	Comments      int
}

// Config says where the headlines come from and how often. An empty URL turns a source off.
type Config struct {
	HackerNewsURL string
	DevToURL      string
	Refresh       time.Duration
}

// DefaultConfig returns the production settings.
// A URL of "off" turns that source off.
func DefaultConfig(c *config.Config) Config {
	return Config{HackerNewsURL: sourceURL(c.NewsHackerNewsURL), DevToURL: sourceURL(c.NewsDevToURL), Refresh: c.NewsRefresh}
}

func sourceURL(v string) string {
	if strings.EqualFold(strings.TrimSpace(v), "off") {
		return ""
	}
	return v
}

// Service fetches and caches the headlines.
type Service struct {
	cfg    Config
	client *http.Client
	clk    clock.Clock
	log    *slog.Logger

	mu      sync.RWMutex
	bySrc   map[string][]Item
	updated time.Time
}

// New returns a service; call Run to start refreshing.
func New(cfg Config, client *http.Client, clk clock.Clock, log *slog.Logger) *Service {
	if client == nil {
		client = &http.Client{Timeout: httpTimeout}
	}
	return &Service{cfg: cfg, client: client, clk: clk, log: log, bySrc: map[string][]Item{}}
}

// List returns the cached headlines (Hacker News first, then DEV, each in the source's order)
// and when they were last refreshed; the zero time before the first success.
func (s *Service) List() ([]Item, time.Time) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Item, 0, len(s.bySrc[SourceHackerNews])+len(s.bySrc[SourceDevTo]))
	out = append(out, s.bySrc[SourceHackerNews]...)
	out = append(out, s.bySrc[SourceDevTo]...)
	return out, s.updated
}

// Run refreshes at once and then every Refresh until ctx ends.
func (s *Service) Run(ctx context.Context) {
	if s.cfg.HackerNewsURL == "" && s.cfg.DevToURL == "" {
		return
	}
	every := cmp.Or(s.cfg.Refresh, 15*time.Minute)
	for {
		s.Refresh(ctx)
		select {
		case <-ctx.Done():
			return
		case <-time.After(every):
		}
	}
}

// Refresh fetches every source. A source that fails keeps its previous headlines.
func (s *Service) Refresh(ctx context.Context) {
	type result struct {
		source string
		items  []Item
		err    error
	}
	fetchers := map[string]func(context.Context) ([]Item, error){}
	if s.cfg.HackerNewsURL != "" {
		fetchers[SourceHackerNews] = s.fetchHackerNews
	}
	if s.cfg.DevToURL != "" {
		fetchers[SourceDevTo] = s.fetchDevTo
	}
	results := make(chan result, len(fetchers))
	for name, fetch := range fetchers {
		go func() {
			items, err := fetch(ctx)
			results <- result{name, items, err}
		}()
	}
	for range fetchers {
		r := <-results
		if r.err != nil {
			s.log.WarnContext(ctx, "news: refresh failed", "source", r.source, "error", r.err)
			continue
		}
		s.mu.Lock()
		s.bySrc[r.source] = r.items
		s.updated = s.clk.Now()
		s.mu.Unlock()
	}
}

func (s *Service) getJSON(ctx context.Context, rawURL string, into any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return fmt.Errorf("news: %w", err)
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "application/json")
	res, err := s.client.Do(req)
	if err != nil {
		return fmt.Errorf("news: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("news: status %d", res.StatusCode)
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, maxBody)).Decode(into); err != nil {
		return fmt.Errorf("news: decode: %w", err)
	}
	return nil
}

// fetchHackerNews reads the front page from the Algolia Hacker News API.
func (s *Service) fetchHackerNews(ctx context.Context) ([]Item, error) {
	var body struct {
		Hits []struct {
			ObjectID    string  `json:"objectID"`
			Title       string  `json:"title"`
			URL         *string `json:"url"`
			Author      string  `json:"author"`
			Points      int     `json:"points"`
			NumComments int     `json:"num_comments"`
			CreatedAtI  int64   `json:"created_at_i"`
		} `json:"hits"`
	}
	if err := s.getJSON(ctx, s.cfg.HackerNewsURL, &body); err != nil {
		return nil, err
	}
	items := make([]Item, 0, len(body.Hits))
	for _, h := range body.Hits {
		if _, err := strconv.ParseUint(h.ObjectID, 10, 64); err != nil {
			continue
		}
		discussion := "https://news.ycombinator.com/item?id=" + h.ObjectID
		link := discussion
		if h.URL != nil && *h.URL != "" {
			link = *h.URL
		}
		item, ok := clean(Item{
			Title: h.Title, URL: link, Source: SourceHackerNews, Author: h.Author, DiscussionURL: discussion,
			PublishedAt: time.Unix(h.CreatedAtI, 0).UTC(), Score: h.Points, Comments: h.NumComments,
		})
		if ok {
			items = append(items, item)
		}
		if len(items) == perSource {
			break
		}
	}
	return items, nil
}

// fetchDevTo reads the top articles of the DEV community API.
func (s *Service) fetchDevTo(ctx context.Context) ([]Item, error) {
	var body []struct {
		Title       string    `json:"title"`
		URL         string    `json:"url"`
		PublishedAt time.Time `json:"published_at"`
		Reactions   int       `json:"public_reactions_count"`
		Comments    int       `json:"comments_count"`
		User        struct {
			Name string `json:"name"`
		} `json:"user"`
	}
	if err := s.getJSON(ctx, s.cfg.DevToURL, &body); err != nil {
		return nil, err
	}
	items := make([]Item, 0, len(body))
	for _, a := range body {
		item, ok := clean(Item{
			Title: a.Title, URL: a.URL, Source: SourceDevTo, Author: a.User.Name, DiscussionURL: a.URL,
			PublishedAt: a.PublishedAt.UTC(), Score: a.Reactions, Comments: a.Comments,
		})
		if ok {
			items = append(items, item)
		}
		if len(items) == perSource {
			break
		}
	}
	return items, nil
}

// clean keeps only headlines with a title and http(s) links, and fills in the site name.
func clean(it Item) (Item, bool) {
	it.Title = strings.TrimSpace(it.Title)
	if it.Title == "" {
		return it, false
	}
	if r := []rune(it.Title); len(r) > maxTitle {
		it.Title = string(r[:maxTitle])
	}
	u, err := webURL(it.URL)
	if err != nil {
		return it, false
	}
	it.Site = strings.TrimPrefix(u.Hostname(), "www.")
	if it.DiscussionURL != "" {
		if _, err := webURL(it.DiscussionURL); err != nil {
			it.DiscussionURL = ""
		}
	}
	it.Author = strings.TrimSpace(it.Author)
	return it, true
}

var errNotWeb = errors.New("not an http(s) URL")

func webURL(raw string) (*url.URL, error) {
	u, err := url.Parse(raw)
	if err != nil {
		return nil, fmt.Errorf("news: %w", err)
	}
	if (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, errNotWeb
	}
	return u, nil
}
