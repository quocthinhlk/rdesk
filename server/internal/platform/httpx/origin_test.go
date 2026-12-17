package httpx_test

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
)

func TestRequireSameOrigin(t *testing.T) {
	public, _ := url.Parse("https://rdesk.example.com")
	h := httpx.RequireSameOrigin(public)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	cases := []struct {
		name    string
		method  string
		headers map[string]string
		want    int
	}{
		{"GET needs nothing", "GET", nil, 204},
		{"POST without header", "POST", map[string]string{"Origin": "https://rdesk.example.com"}, 403},
		{"POST with header and origin", "POST", map[string]string{"X-RDesk-Request": "1", "Origin": "https://rdesk.example.com"}, 204},
		{"POST without origin (agent)", "POST", map[string]string{"X-RDesk-Request": "1"}, 204},
		{"POST from another origin", "POST", map[string]string{"X-RDesk-Request": "1", "Origin": "https://evil.example.com"}, 403},
		{"POST from http origin", "POST", map[string]string{"X-RDesk-Request": "1", "Origin": "http://rdesk.example.com"}, 403},
		{"POST null origin", "POST", map[string]string{"X-RDesk-Request": "1", "Origin": "null"}, 403},
		{"POST cross-site fetch", "POST", map[string]string{"X-RDesk-Request": "1", "Sec-Fetch-Site": "cross-site"}, 403},
		{"DELETE header wrong value", "DELETE", map[string]string{"X-RDesk-Request": "true"}, 403},
	}
	for _, tc := range cases {
		r := httptest.NewRequest(tc.method, "/v1/auth/login", nil)
		for k, v := range tc.headers {
			r.Header.Set(k, v)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		if rec.Code != tc.want {
			t.Errorf("%s: got %d, want %d", tc.name, rec.Code, tc.want)
		}
	}
}
