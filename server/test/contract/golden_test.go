// Package contract checks that the generated Protobuf code of the three languages agrees on the
// wire format. This test writes proto/testdata/golden.json; the TypeScript test in
// web/packages/proto and the Swift test in macos/Packages/RDProto decode the same bytes.
package contract_test

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"flag"
	"os"
	"testing"

	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

const goldenPath = "../../../proto/testdata/golden.json"

var update = flag.Bool("update", false, "rewrite proto/testdata/golden.json")

func goldenMessages() map[string]proto.Message {
	return map[string]proto.Message{
		"server_frame_session_request": &rdeskv1.ServerFrame{
			Version: 1, MsgId: 7, CorrelationId: 3, TsUnixMs: 1_700_000_000_123,
			Payload: &rdeskv1.ServerFrame_SessionRequest{SessionRequest: &rdeskv1.SessionRequest{
				SessionId: "0193b8e4-7c2a-7000-8000-000000000001",
				IceServers: []*rdeskv1.IceServer{{ //nolint:gosec // sample TURN credential in a test fixture
					Urls:     []string{"stun:turn.example.com:3478", "turn:turn.example.com:3478?transport=udp"},
					Username: "1700000600:s1", Credential: "c2VjcmV0",
				}},
				ViewerUserAgent: "Mozilla/5.0",
				RequestedPreset: rdeskv1.QualityPreset_QUALITY_PRESET_BALANCED,
			}},
		},
		"input_event_key": &rdeskv1.InputEvent{
			Seq: 42, TsMs: 1_700_000_000_456,
			Event: &rdeskv1.InputEvent_Key{Key: &rdeskv1.Key{
				Code: "KeyA", Key: "A", Down: true,
				Modifiers: uint32(rdeskv1.Modifier_MODIFIER_SHIFT | rdeskv1.Modifier_MODIFIER_META),
			}},
		},
		"input_event_pointer_button": &rdeskv1.InputEvent{
			Seq: 43,
			Event: &rdeskv1.InputEvent_PointerButton{PointerButton: &rdeskv1.PointerButton{
				Button: rdeskv1.PointerButtonType_POINTER_BUTTON_TYPE_RIGHT, Down: true, ClickCount: 1, X: 0.25, Y: 0.75,
			}},
		},
	}
}

func TestGolden(t *testing.T) {
	encoded := map[string]string{}
	for name, msg := range goldenMessages() {
		data, err := proto.MarshalOptions{Deterministic: true}.Marshal(msg)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		encoded[name] = base64.StdEncoding.EncodeToString(data)
	}
	want, err := json.MarshalIndent(encoded, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	want = append(want, '\n')

	if *update {
		if err := os.WriteFile(goldenPath, want, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	got, err := os.ReadFile(goldenPath)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, want) {
		t.Fatal("proto/testdata/golden.json is out of date; run: go test ./test/contract -update")
	}
}

// The limits in docs/PROTOCOL.md: a full Chunk must fit in one 64 KiB DataChannel message.
func TestChunkFitsDataChannelMessage(t *testing.T) {
	msg := &rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_Chunk{Chunk: &rdeskv1.Chunk{
		TransferId: "0193b8e4-7c2a-7000-8000-000000000002",
		Offset:     1 << 50,
		Data:       make([]byte, 60*1024),
	}}}
	if size := proto.Size(msg); size > 64*1024 {
		t.Fatalf("a 60 KiB chunk encodes to %d bytes, over 64 KiB", size)
	}
}
