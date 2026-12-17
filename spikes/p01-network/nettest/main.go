// Command nettest is a throwaway probe server for the P01 network and P02 media spikes.
package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha1" // TURN REST credentials are defined with HMAC-SHA1.
	"crypto/subtle"
	"embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/coder/websocket"
)

const (
	credentialTTL = 10 * time.Minute
	minSecretLen  = 16
	wsReadLimit   = 1024
	wsIdleTimeout = 30 * time.Second
)

//go:embed static
var staticFiles embed.FS

type config struct {
	turnDomain string
	turnSecret string
	spikeKey   string
	tls443     bool
}

type credsResponse struct {
	Username      string `json:"username"`
	Credential    string `json:"credential"`
	TTLSeconds    int    `json:"ttlSeconds"`
	TurnDomain    string `json:"turnDomain"`
	TLS443Enabled bool   `json:"tls443Enabled"`
}

func turnCredential(secret string, expiry time.Time) (username, credential string) {
	username = fmt.Sprintf("%d:spike", expiry.Unix())
	mac := hmac.New(sha1.New, []byte(secret))
	mac.Write([]byte(username))
	return username, base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

func newHandler(cfg config, now func() time.Time) (http.Handler, error) {
	static, err := fs.Sub(staticFiles, "static")
	if err != nil {
		return nil, fmt.Errorf("open static files: %w", err)
	}

	mux := http.NewServeMux()
	page := func(name string) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Security-Policy",
				"default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'")
			w.Header().Set("Cache-Control", "no-store")
			http.ServeFileFS(w, r, static, name)
		}
	}
	mux.HandleFunc("GET /test", page("test.html"))
	mux.HandleFunc("GET /viewer", page("viewer.html"))
	mux.Handle("GET /static/", http.StripPrefix("/static/", http.FileServerFS(static)))
	mux.HandleFunc("GET /creds", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("key")), []byte(cfg.spikeKey)) != 1 {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		username, credential := turnCredential(cfg.turnSecret, now().Add(credentialTTL))
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(credsResponse{
			Username:      username,
			Credential:    credential,
			TTLSeconds:    int(credentialTTL.Seconds()),
			TurnDomain:    cfg.turnDomain,
			TLS443Enabled: cfg.tls443,
		})
	})
	mux.HandleFunc("GET /ws", echo)
	mux.HandleFunc("GET /signal", newHub().handler(cfg.spikeKey))
	return mux, nil
}

// echo returns every message unchanged. websocket.Accept rejects cross-origin browsers.
func echo(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(wsReadLimit)

	for {
		ctx, cancel := context.WithTimeout(r.Context(), wsIdleTimeout)
		typ, data, err := conn.Read(ctx)
		if err == nil {
			err = conn.Write(ctx, typ, data)
		}
		cancel()
		if err != nil {
			return
		}
	}
}

func loadConfig() (config, error) {
	cfg := config{
		turnDomain: os.Getenv("TURN_DOMAIN"),
		turnSecret: os.Getenv("TURN_SECRET"),
		spikeKey:   os.Getenv("SPIKE_KEY"),
		tls443:     os.Getenv("TURN_TLS_443_ENABLED") == "true",
	}
	if cfg.turnDomain == "" {
		return config{}, errors.New("TURN_DOMAIN is required")
	}
	if len(cfg.turnSecret) < minSecretLen || len(cfg.spikeKey) < minSecretLen {
		return config{}, fmt.Errorf("TURN_SECRET and SPIKE_KEY must have at least %d characters", minSecretLen)
	}
	return cfg, nil
}

func run() error {
	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	handler, err := newHandler(cfg, time.Now)
	if err != nil {
		return err
	}
	srv := &http.Server{Addr: ":8080", Handler: handler, ReadHeaderTimeout: 5 * time.Second}
	slog.Info("listening", "addr", srv.Addr, "tls443", cfg.tls443)
	return srv.ListenAndServe()
}

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}
