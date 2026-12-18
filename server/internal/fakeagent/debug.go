package fakeagent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"strconv"
	"time"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

var errNoSession = errors.New("no open session")

// listenLoopback listens on addr, which must be a loopback address: the debug endpoints have no
// authentication.
func listenLoopback(addr string) (net.Listener, error) {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return nil, fmt.Errorf("debug address: %w", err)
	}
	ip := net.ParseIP(host)
	if host != "localhost" && (ip == nil || !ip.IsLoopback()) {
		return nil, fmt.Errorf("debug address %q is not a loopback address", addr)
	}
	l, err := (&net.ListenConfig{}).Listen(context.Background(), "tcp", addr)
	if err != nil {
		return nil, fmt.Errorf("listen %s: %w", addr, err)
	}
	return l, nil
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

// serveDebug starts the debug server; the returned func stops it.
func (a *Agent) serveDebug(ctx context.Context) func() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /debug/events", func(w http.ResponseWriter, r *http.Request) {
		since, _ := strconv.ParseUint(r.URL.Query().Get("since"), 10, 64)
		ev := a.ev.since(since, r.URL.Query().Get("kind"))
		if ev == nil {
			ev = []Event{}
		}
		writeJSON(w, http.StatusOK, ev)
	})
	mux.HandleFunc("POST /debug/clipboard", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Text  string `json:"text"`
			Items []struct {
				Mime    string `json:"mime"`
				DataB64 []byte `json:"data_b64"` // encoding/json decodes base64 into []byte
			} `json:"items"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 128<<10)).Decode(&body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad json"})
			return
		}
		var items []*rdeskv1.ClipboardItem
		if body.Text != "" {
			items = append(items, &rdeskv1.ClipboardItem{Mime: "text/plain", Data: []byte(body.Text)})
		}
		total := len(body.Text)
		for _, it := range body.Items {
			items = append(items, &rdeskv1.ClipboardItem{Mime: it.Mime, Data: it.DataB64})
			total += len(it.DataB64)
		}
		if total > 60<<10 {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "clipboard over 60 KiB"})
			return
		}
		if err := a.pushClipboard(items); err != nil {
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"seq": a.clipboardTx.Load()})
	})
	mux.HandleFunc("POST /debug/status", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			ScreenLocked       bool     `json:"screen_locked"`
			DisplayAsleep      bool     `json:"display_asleep"`
			SecureInput        bool     `json:"secure_input"`
			PermissionsMissing []string `json:"permissions_missing"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad json"})
			return
		}
		st := &rdeskv1.AgentStatus{ScreenLocked: body.ScreenLocked, DisplayAsleep: body.DisplayAsleep, SecureInput: body.SecureInput}
		for _, p := range body.PermissionsMissing {
			switch p {
			case "screen_recording":
				st.PermissionsMissing = append(st.PermissionsMissing, rdeskv1.Permission_PERMISSION_SCREEN_RECORDING)
			case "accessibility":
				st.PermissionsMissing = append(st.PermissionsMissing, rdeskv1.Permission_PERMISSION_ACCESSIBILITY)
			default:
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "unknown permission " + p})
				return
			}
		}
		a.setStatus(st)
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
	})
	mux.HandleFunc("POST /debug/drop", func(w http.ResponseWriter, r *http.Request) {
		secs := 10.0
		if v := r.URL.Query().Get("seconds"); v != "" {
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 && f <= 600 {
				secs = f
			}
		}
		a.Drop(time.Duration(secs * float64(time.Second)))
		writeJSON(w, http.StatusOK, map[string]float64{"seconds": secs})
	})
	mux.HandleFunc("GET /debug/state", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, a.state())
	})

	srv := &http.Server{Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	go func() { _ = srv.Serve(a.debug) }()
	return func() {
		sctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Second)
		defer cancel()
		_ = srv.Shutdown(sctx)
	}
}

// state is the body of GET /debug/state.
func (a *Agent) state() map[string]any {
	a.statusMu.Lock()
	defer a.statusMu.Unlock()
	out := map[string]any{
		"device_id": a.DeviceID().String(), "connected": a.connected.Load(), "session_id": a.sessionID(),
		"drops": a.drops.Load(), "sandbox": a.files.root,
	}
	if a.clipboard != nil {
		items := make([]map[string]any, 0, len(a.clipboard.Items))
		for _, it := range a.clipboard.Items {
			items = append(items, map[string]any{"mime": it.Mime, "data": string(it.Data)})
		}
		out["clipboard"] = map[string]any{"seq": a.clipboard.Seq, "items": items}
	}
	if a.quality != nil {
		out["quality"] = map[string]any{"preset": a.quality.Preset.String(), "max_fps": a.quality.MaxFps, "max_bitrate_kbps": a.quality.MaxBitrateKbps}
	}
	if a.resize != nil {
		out["resize"] = map[string]any{"width": a.resize.Width, "height": a.resize.Height, "device_pixel_ratio": a.resize.DevicePixelRatio}
	}
	out["status"] = map[string]any{
		"screen_locked": a.status.ScreenLocked, "display_asleep": a.status.DisplayAsleep, "secure_input": a.status.SecureInput,
		"permissions_missing": len(a.status.PermissionsMissing),
	}
	return out
}
