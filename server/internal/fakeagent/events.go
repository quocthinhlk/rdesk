package fakeagent

import (
	"encoding/json"
	"os"
	"sync"
	"time"

	"google.golang.org/protobuf/encoding/protojson"
	"google.golang.org/protobuf/proto"
)

const maxEvents = 10000

// Event is one thing the agent saw, for tests to assert on (GET /debug/events).
type Event struct {
	Seq    uint64          `json:"seq"`
	TimeMS int64           `json:"ts_ms"`
	Kind   string          `json:"kind"` // ws, session, input, clipboard, control, file
	Name   string          `json:"name"`
	Data   json.RawMessage `json:"data,omitempty"`
}

// eventLog keeps the last events in memory and writes input events to a JSONL file.
type eventLog struct {
	mu     sync.Mutex
	seq    uint64
	events []Event
	jsonl  *os.File
}

func newEventLog(jsonlPath string) (*eventLog, error) {
	l := &eventLog{}
	if jsonlPath != "" {
		f, err := os.OpenFile(jsonlPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600) //nolint:gosec // state directory
		if err != nil {
			return nil, err //nolint:wrapcheck // the caller adds the context
		}
		l.jsonl = f
	}
	return l, nil
}

// add records an event. data may be nil, a proto message or anything JSON can encode.
func (l *eventLog) add(kind, name string, data any) Event {
	var raw json.RawMessage
	switch v := data.(type) {
	case nil:
	case proto.Message:
		raw, _ = protojson.Marshal(v)
	default:
		raw, _ = json.Marshal(v)
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	l.seq++
	e := Event{Seq: l.seq, TimeMS: time.Now().UnixMilli(), Kind: kind, Name: name, Data: raw}
	l.events = append(l.events, e)
	if len(l.events) > maxEvents {
		l.events = append([]Event(nil), l.events[len(l.events)-maxEvents:]...)
	}
	if kind == "input" && l.jsonl != nil {
		line, _ := json.Marshal(e)
		_, _ = l.jsonl.Write(append(line, '\n'))
	}
	return e
}

// since returns the events after seq, optionally only of one kind.
func (l *eventLog) since(seq uint64, kind string) []Event {
	l.mu.Lock()
	defer l.mu.Unlock()
	var out []Event
	for _, e := range l.events {
		if e.Seq > seq && (kind == "" || e.Kind == kind) {
			out = append(out, e)
		}
	}
	return out
}

func (l *eventLog) close() {
	if l.jsonl != nil {
		_ = l.jsonl.Close()
	}
}
