// Command server is the RDesk backend: REST API, WebSocket gateway and admin CLI in one binary.
package main

import (
	"fmt"
	"io"
	"os"
)

// version is set at build time with -ldflags "-X main.version=...".
var version = "dev"

func run(out io.Writer) error {
	if _, err := fmt.Fprintf(out, "rdesk server %s\n", version); err != nil {
		return fmt.Errorf("print version: %w", err)
	}
	return nil
}

func main() {
	if err := run(os.Stdout); err != nil {
		os.Exit(1)
	}
}
