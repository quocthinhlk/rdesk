// Package migrations embeds the goose SQL migrations into the server binary.
package migrations

import "embed"

// FS holds every migration, applied in file-name order.
//
//go:embed *.sql
var FS embed.FS
