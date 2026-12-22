package handler

import (
	"context"
	"testing"
	"time"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	newssvc "github.com/quocthinhlk/rdesk/server/internal/news/service"
)

type fakeLister struct {
	items []newssvc.Item
	at    time.Time
}

func (f fakeLister) List() ([]newssvc.Item, time.Time) { return f.items, f.at }

func TestListNewsMapsTheHeadlines(t *testing.T) {
	at := time.Date(2026, 12, 22, 10, 0, 0, 0, time.UTC)
	h := New(fakeLister{at: at, items: []newssvc.Item{
		{Title: "A", URL: "https://a.example/x", Source: newssvc.SourceDevTo, Site: "a.example", PublishedAt: at, Score: 7},
		{Title: "B", URL: "https://b.example", Source: newssvc.SourceHackerNews, Site: "b.example", Author: "ada",
			DiscussionURL: "https://news.ycombinator.com/item?id=1", Comments: 3},
	}})
	res, err := h.ListNews(context.Background(), api.ListNewsRequestObject{})
	if err != nil {
		t.Fatal(err)
	}
	out, ok := res.(api.ListNews200JSONResponse)
	if !ok || out.UpdatedAt == nil || !out.UpdatedAt.Equal(at) || len(out.Items) != 2 {
		t.Fatalf("got %#v", res)
	}
	if a := out.Items[0]; a.Source != api.Devto || *a.Score != 7 || a.Author != nil || a.DiscussionUrl != nil {
		t.Errorf("first = %#v", a)
	}
	if b := out.Items[1]; *b.Author != "ada" || *b.DiscussionUrl != "https://news.ycombinator.com/item?id=1" || *b.Comments != 3 {
		t.Errorf("second = %#v", b)
	}
	// Before the first refresh: an empty list and no time.
	empty, _ := New(fakeLister{}).ListNews(context.Background(), api.ListNewsRequestObject{})
	if e := empty.(api.ListNews200JSONResponse); len(e.Items) != 0 || e.UpdatedAt != nil {
		t.Errorf("empty = %#v", e)
	}
}
