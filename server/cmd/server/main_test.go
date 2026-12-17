package main

import (
	"strings"
	"testing"
)

func TestRunPrintsVersion(t *testing.T) {
	var out strings.Builder
	if err := run(&out); err != nil {
		t.Fatal(err)
	}
	if got, want := out.String(), "rdesk server dev\n"; got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
}
