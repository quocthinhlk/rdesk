//go:build integration

package integration_test

import (
	"io"
	"log/slog"

	"google.golang.org/protobuf/encoding/protojson"
	"google.golang.org/protobuf/proto"
)

func quietLogger() *slog.Logger { return slog.New(slog.NewTextHandler(io.Discard, nil)) }

func protoJSON(raw []byte, m proto.Message) error { return protojson.Unmarshal(raw, m) }
