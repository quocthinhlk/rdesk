// Package httpx holds the HTTP router, middleware and the RFC 9457 error writer.
package httpx

import (
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"strconv"

	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/log"
)

// ProblemType returns the problem "type" URI for a code. A URN, because the server does not host
// documentation pages; clients branch on "code".
func ProblemType(code string) string { return "urn:rdesk:problem:" + code }

var kindStatus = map[apperr.Kind]int{
	apperr.KindInternal:        http.StatusInternalServerError,
	apperr.KindInvalid:         http.StatusBadRequest,
	apperr.KindUnauthenticated: http.StatusUnauthorized,
	apperr.KindForbidden:       http.StatusForbidden,
	apperr.KindNotFound:        http.StatusNotFound,
	apperr.KindConflict:        http.StatusConflict,
	apperr.KindRateLimited:     http.StatusTooManyRequests,
	apperr.KindNotImplemented:  http.StatusNotImplemented,
}

// StatusOf returns the HTTP status for an apperr kind.
func StatusOf(kind apperr.Kind) int {
	if s, ok := kindStatus[kind]; ok {
		return s
	}
	return http.StatusInternalServerError
}

// WriteProblem writes an application/problem+json response.
func WriteProblem(w http.ResponseWriter, status int, code, detail string, extra map[string]any) {
	body := make(map[string]any, len(extra)+5)
	for k, v := range extra {
		body[k] = v
	}
	body["type"] = ProblemType(code)
	body["title"] = http.StatusText(status)
	body["status"] = status
	body["code"] = code
	if detail != "" {
		body["detail"] = detail
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// WriteError writes err as a problem. An *apperr.Error keeps its code and detail; anything else
// is logged and becomes a bare 500, so internal messages never reach the client.
func WriteError(w http.ResponseWriter, r *http.Request, err error) {
	if e, ok := apperr.As(err); ok && e.Kind != apperr.KindInternal {
		if e.Kind == apperr.KindRateLimited && e.RetryAfter > 0 {
			w.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(e.RetryAfter.Seconds()))))
		}
		WriteProblem(w, StatusOf(e.Kind), e.Code, e.Detail, e.Extra)
		return
	}
	log.FromContext(r.Context()).ErrorContext(r.Context(), "request failed", "error", err)
	WriteProblem(w, http.StatusInternalServerError, "internal", "", nil)
}

// WriteRequestError handles errors from decoding the request (bad JSON, bad parameters).
func WriteRequestError(w http.ResponseWriter, _ *http.Request, err error) {
	var tooBig *http.MaxBytesError
	if errors.As(err, &tooBig) {
		WriteProblem(w, http.StatusRequestEntityTooLarge, "invalid_request", "Request body is too large.", nil)
		return
	}
	WriteProblem(w, http.StatusBadRequest, "invalid_request", "The request could not be decoded.", nil)
}
