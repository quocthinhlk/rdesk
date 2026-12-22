// Package handler serves the public headlines (GET /v1/news).
package handler

import (
	"context"
	"time"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	newssvc "github.com/quocthinhlk/rdesk/server/internal/news/service"
)

// Lister is the part of the news service the handler needs.
type Lister interface {
	List() ([]newssvc.Item, time.Time)
}

// Handler implements the news operation of the strict server.
type Handler struct{ news Lister }

// New returns the handler.
func New(news Lister) *Handler { return &Handler{news: news} }

// ListNews returns the cached headlines; an empty list until the first refresh, or when the
// server runs without news (nil handler).
func (h *Handler) ListNews(context.Context, api.ListNewsRequestObject) (api.ListNewsResponseObject, error) {
	if h == nil || h.news == nil {
		return api.ListNews200JSONResponse{Items: []api.NewsItem{}}, nil
	}
	items, updated := h.news.List()
	out := api.ListNews200JSONResponse{Items: make([]api.NewsItem, 0, len(items))}
	if !updated.IsZero() {
		out.UpdatedAt = &updated
	}
	for _, it := range items {
		n := api.NewsItem{
			Title: it.Title, Url: it.URL, Source: api.NewsItemSource(it.Source), Site: it.Site,
			PublishedAt: it.PublishedAt, Score: &it.Score, Comments: &it.Comments,
		}
		if it.Author != "" {
			n.Author = &it.Author
		}
		if it.DiscussionURL != "" {
			n.DiscussionUrl = &it.DiscussionURL
		}
		out.Items = append(out.Items, n)
	}
	return out, nil
}
