package gateway

import (
	"github.com/coder/websocket"

	"github.com/quocthinhlk/rdesk/server/internal/platform/wsx"
)

// Close codes of docs/PROTOCOL.md 1.3.
const (
	badRequest      = wsx.CloseBadRequest
	unauthenticated = wsx.CloseUnauthenticated
	forbidden       = wsx.CloseForbidden
	wsxReplaced     = wsx.CloseReplaced
	rateLimited     = wsx.CloseRateLimited
	internalError   = websocket.StatusInternalError
)
