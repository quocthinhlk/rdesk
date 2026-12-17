package httpx

import (
	"net/http"
	"net/url"
)

// CSRFHeader must be "1" on every request that is not a GET (CLAUDE.md §7.8). A browser cannot add
// it to a cross-site request without a CORS preflight, which the server never approves.
const CSRFHeader = "X-RDesk-Request"

// RequireSameOrigin rejects state-changing requests that lack the CSRF header, carry an Origin other
// than the public origin, or are marked cross-site by the browser. Requests without Origin (the
// macOS agent, curl) pass when they carry the header.
func RequireSameOrigin(public *url.URL) func(http.Handler) http.Handler {
	want := public.Scheme + "://" + public.Host
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch r.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
				next.ServeHTTP(w, r)
				return
			}
			if r.Header.Get(CSRFHeader) != "1" {
				WriteProblem(w, http.StatusForbidden, "origin_rejected", "Missing header "+CSRFHeader+": 1.", nil)
				return
			}
			if origin := r.Header.Get("Origin"); origin != "" && origin != want {
				WriteProblem(w, http.StatusForbidden, "origin_rejected", "Origin not allowed.", nil)
				return
			}
			if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
				WriteProblem(w, http.StatusForbidden, "origin_rejected", "Cross-site request.", nil)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
