//go:build ignore

// totp prints the current TOTP code (RFC 6238, SHA-1, 6 digits, 30 s) of a base32 secret. The e2e
// scripts use it to confirm `admin bootstrap` without a phone. Usage: go run totp.go <secret>
package main

import (
	"crypto/hmac"
	"crypto/sha1" //nolint:gosec // RFC 6238 default
	"encoding/base32"
	"encoding/binary"
	"fmt"
	"os"
	"strings"
	"time"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: go run totp.go <base32 secret>")
		os.Exit(2)
	}
	key, err := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(strings.ToUpper(strings.TrimRight(os.Args[1], "=")))
	if err != nil {
		fmt.Fprintln(os.Stderr, "bad secret:", err)
		os.Exit(2)
	}
	var msg [8]byte
	binary.BigEndian.PutUint64(msg[:], uint64(time.Now().Unix()/30)) //nolint:gosec // positive
	mac := hmac.New(sha1.New, key)
	mac.Write(msg[:])
	sum := mac.Sum(nil)
	off := sum[len(sum)-1] & 0x0f
	code := (binary.BigEndian.Uint32(sum[off:off+4]) & 0x7fffffff) % 1_000_000
	fmt.Printf("%06d\n", code)
}
