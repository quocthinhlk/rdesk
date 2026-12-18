package gateway

import "errors"

var (
	errBadFrame    = errors.New("gateway: bad frame")
	errRateLimited = errors.New("gateway: rate limited")
)
