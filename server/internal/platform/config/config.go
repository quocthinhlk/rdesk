// Package config loads the server configuration from RDESK_* environment variables.
// See docs/ops/config.md for every variable.
package config

import (
	"encoding/base64"
	"errors"
	"fmt"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/caarlos0/env/v11"
)

// Environments.
const (
	EnvDev  = "dev"
	EnvProd = "prod"
)

// Config is the validated server configuration.
type Config struct {
	Env      string `env:"RDESK_ENV" envDefault:"prod"`
	LogLevel string `env:"RDESK_LOG_LEVEL" envDefault:"info"`

	HTTPAddr    string `env:"RDESK_HTTP_ADDR" envDefault:":8080"`
	MetricsAddr string `env:"RDESK_METRICS_ADDR" envDefault:"127.0.0.1:9090"`
	// PublicURL is the origin browsers use, for example https://rdesk.example.com.
	PublicURL      string        `env:"RDESK_PUBLIC_URL,required"`
	TrustedProxies []string      `env:"RDESK_TRUSTED_PROXIES" envSeparator:","`
	RequestTimeout time.Duration `env:"RDESK_REQUEST_TIMEOUT" envDefault:"30s"`

	DatabaseURL    string `env:"RDESK_DATABASE_URL,required"`
	DatabaseMaxCon int32  `env:"RDESK_DATABASE_MAX_CONNS" envDefault:"10"`
	// DataKey is 32 bytes, base64, used for AES-256-GCM of stored secrets.
	DataKey string `env:"RDESK_DATA_KEY,required"`

	SessionIdleTTL     time.Duration `env:"RDESK_SESSION_IDLE_TTL" envDefault:"2h"`
	SessionAbsoluteTTL time.Duration `env:"RDESK_SESSION_ABSOLUTE_TTL" envDefault:"24h"`
	// LoginRate is "<requests>/<duration>", for example "10/1m": per IP and per account.
	LoginRate string `env:"RDESK_LOGIN_RATE" envDefault:"10/1m"`

	// Parsed values, filled by Load.
	PublicOrigin    *url.URL       `env:"-"`
	TrustedPrefixes []netip.Prefix `env:"-"`
	DataKeyBytes    []byte         `env:"-"`
	LoginRateLimit  Rate           `env:"-"`
}

// Rate is a number of events per period.
type Rate struct {
	Count  int
	Period time.Duration
}

// ParseRate parses "<count>/<duration>", for example "10/1m".
func ParseRate(s string) (Rate, error) {
	count, period, ok := strings.Cut(s, "/")
	if !ok {
		return Rate{}, fmt.Errorf("rate %q: want <count>/<duration>, for example 10/1m", s)
	}
	n, err := strconv.Atoi(count)
	if err != nil || n < 1 {
		return Rate{}, fmt.Errorf("rate %q: count must be a positive integer", s)
	}
	d, err := time.ParseDuration(period)
	if err != nil || d <= 0 {
		return Rate{}, fmt.Errorf("rate %q: period must be a positive duration", s)
	}
	return Rate{Count: n, Period: d}, nil
}

// Load reads and validates the environment. lookup is os.LookupEnv outside tests.
func Load(lookup func(string) (string, bool)) (*Config, error) {
	environ := map[string]string{}
	for _, key := range keys() {
		if v, ok := lookup(key); ok {
			environ[key] = v
		}
	}
	var cfg Config
	if err := env.ParseWithOptions(&cfg, env.Options{Environment: environ}); err != nil {
		return nil, fmt.Errorf("configuration: %w", err)
	}
	if err := cfg.validate(); err != nil {
		return nil, fmt.Errorf("configuration: %w", err)
	}
	return &cfg, nil
}

// keys lists every variable Load reads.
func keys() []string {
	return []string{
		"RDESK_ENV", "RDESK_LOG_LEVEL", "RDESK_HTTP_ADDR", "RDESK_METRICS_ADDR", "RDESK_PUBLIC_URL",
		"RDESK_TRUSTED_PROXIES", "RDESK_REQUEST_TIMEOUT", "RDESK_DATABASE_URL", "RDESK_DATABASE_MAX_CONNS",
		"RDESK_DATA_KEY", "RDESK_SESSION_IDLE_TTL", "RDESK_SESSION_ABSOLUTE_TTL", "RDESK_LOGIN_RATE",
	}
}

func (c *Config) validate() error {
	var errs []error
	fail := func(format string, args ...any) { errs = append(errs, fmt.Errorf(format, args...)) }

	if c.Env != EnvDev && c.Env != EnvProd {
		fail("RDESK_ENV must be %q or %q", EnvDev, EnvProd)
	}
	switch c.LogLevel {
	case "debug", "info", "warn", "error":
	default:
		fail("RDESK_LOG_LEVEL must be debug, info, warn or error")
	}

	u, err := url.Parse(c.PublicURL)
	switch {
	case err != nil || u.Host == "" || u.Path != "" && u.Path != "/" || u.RawQuery != "":
		fail("RDESK_PUBLIC_URL must be an origin such as https://rdesk.example.com")
	case u.Scheme == "https":
	case u.Scheme == "http" && c.Env == EnvDev && u.Hostname() == "localhost":
	default:
		fail("RDESK_PUBLIC_URL must use https (http is only allowed for localhost with RDESK_ENV=dev)")
	}
	if err == nil {
		c.PublicOrigin = &url.URL{Scheme: u.Scheme, Host: u.Host}
	}

	for _, p := range c.TrustedProxies {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		prefix, err := netip.ParsePrefix(p)
		if err != nil {
			addr, aerr := netip.ParseAddr(p)
			if aerr != nil {
				fail("RDESK_TRUSTED_PROXIES: %q is not an IP or CIDR", p)
				continue
			}
			prefix = netip.PrefixFrom(addr, addr.BitLen())
		}
		c.TrustedPrefixes = append(c.TrustedPrefixes, prefix.Masked())
	}

	if _, err := url.Parse(c.DatabaseURL); err != nil || !strings.HasPrefix(c.DatabaseURL, "postgres") {
		// Never echo the value: it contains the password.
		fail("RDESK_DATABASE_URL must be a postgres:// URL")
	}
	if c.DatabaseMaxCon < 1 {
		fail("RDESK_DATABASE_MAX_CONNS must be at least 1")
	}
	key, err := base64.StdEncoding.DecodeString(c.DataKey)
	if err != nil || len(key) != 32 {
		fail("RDESK_DATA_KEY must be 32 bytes in base64 (openssl rand -base64 32)")
	}
	c.DataKeyBytes = key

	if c.RequestTimeout <= 0 {
		fail("RDESK_REQUEST_TIMEOUT must be positive")
	}
	if c.SessionIdleTTL <= 0 || c.SessionAbsoluteTTL <= 0 || c.SessionIdleTTL > c.SessionAbsoluteTTL {
		fail("RDESK_SESSION_IDLE_TTL and RDESK_SESSION_ABSOLUTE_TTL must be positive, idle not above absolute")
	}
	if c.LoginRateLimit, err = ParseRate(c.LoginRate); err != nil {
		fail("RDESK_LOGIN_RATE: %w", err)
	}
	return errors.Join(errs...)
}

// IsDev reports whether the server runs in development mode.
func (c *Config) IsDev() bool { return c.Env == EnvDev }

// Redacted describes the configuration without secrets, for the startup log.
func (c *Config) Redacted() map[string]any {
	return map[string]any{
		"env":                  c.Env,
		"log_level":            c.LogLevel,
		"http_addr":            c.HTTPAddr,
		"metrics_addr":         c.MetricsAddr,
		"public_url":           c.PublicOrigin.String(),
		"trusted_proxies":      c.TrustedPrefixes,
		"request_timeout":      c.RequestTimeout.String(),
		"database_url":         "[REDACTED]",
		"database_max_conns":   c.DatabaseMaxCon,
		"data_key":             "[REDACTED]",
		"session_idle_ttl":     c.SessionIdleTTL.String(),
		"session_absolute_ttl": c.SessionAbsoluteTTL.String(),
		"login_rate":           c.LoginRate,
	}
}
