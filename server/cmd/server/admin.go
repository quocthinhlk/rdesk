package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"golang.org/x/term"
	"rsc.io/qr"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	identitysvc "github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/db"
)

// newAdminCmd groups administration commands. They call the service layer, never SQL.
func newAdminCmd(e *env) *cobra.Command {
	admin := &cobra.Command{Use: "admin", Short: "Administration commands"}
	user := &cobra.Command{Use: "user", Short: "Manage a user"}
	sessions := &cobra.Command{Use: "sessions", Short: "Manage a user's web sessions"}
	sessions.AddCommand(newRevokeAllCmd(e))
	user.AddCommand(newResetPasswordCmd(e), newResetTOTPCmd(e), sessions)
	admin.AddCommand(newBootstrapCmd(e), user, newTokenCmd(e), newDeviceCmd(e))
	return admin
}

// withServices opens the database and the service layer for one command.
func withServices(ctx context.Context, e *env, fn func(cfgDev bool, s *app.Services) error) error {
	cfg, err := e.loadConfig()
	if err != nil {
		return err
	}
	pool, err := db.Open(ctx, cfg.DatabaseURL, 2)
	if err != nil {
		return err
	}
	defer pool.Close()
	svcs, err := app.NewServices(pool, clock.Real{}, cfg.DataKeyBytes, app.DefaultServicesConfig(cfg), nil)
	if err != nil {
		return err
	}
	return fn(cfg.IsDev(), svcs)
}

// input reads answers from stdin: without echo on a terminal, line by line otherwise (scripts, e2e).
func (e *env) terminal() (int, bool) {
	f, ok := e.stdin.(*os.File)
	if !ok || !term.IsTerminal(int(f.Fd())) { //nolint:gosec // file descriptors fit in int
		return 0, false
	}
	return int(f.Fd()), true //nolint:gosec // file descriptors fit in int
}

func (e *env) readLine(prompt string) (string, error) {
	fmt.Fprint(e.stderr, prompt)
	if e.lines == nil {
		e.lines = bufio.NewReader(e.stdin)
	}
	line, err := e.lines.ReadString('\n')
	if err != nil && (line == "" || !errors.Is(err, io.EOF)) {
		return "", fmt.Errorf("read input: %w", err)
	}
	return strings.TrimRight(line, "\r\n"), nil
}

func (e *env) readSecret(prompt string) (string, error) {
	fd, ok := e.terminal()
	if !ok {
		return e.readLine(prompt)
	}
	fmt.Fprint(e.stderr, prompt)
	b, err := term.ReadPassword(fd)
	fmt.Fprintln(e.stderr)
	if err != nil {
		return "", fmt.Errorf("read password: %w", err)
	}
	return string(b), nil
}

// readNewPassword asks twice on a terminal and checks the length before any work is done.
func (e *env) readNewPassword() (string, error) {
	pw, err := e.readSecret("New password: ")
	if err != nil {
		return "", err
	}
	if n := len([]rune(pw)); n < identitysvc.MinPasswordLen {
		return "", fmt.Errorf("password must be at least %d characters", identitysvc.MinPasswordLen)
	}
	if _, ok := e.terminal(); ok {
		again, err := e.readSecret("Repeat password: ")
		if err != nil {
			return "", err
		}
		if again != pw {
			return "", errors.New("passwords do not match")
		}
	}
	return pw, nil
}

// enroll shows a new TOTP secret and makes the user prove the authenticator app has it.
func (e *env) enroll(username, fixedSecret string, dev bool) (*identitysvc.Enrollment, error) {
	var secret []byte
	if fixedSecret != "" {
		if !dev {
			return nil, errors.New("--totp-secret is only allowed with RDESK_ENV=dev")
		}
		s, err := identitysvc.ParseTOTPSecret(fixedSecret)
		if err != nil {
			return nil, err
		}
		secret = s
	}
	enr, err := identitysvc.NewEnrollment(username, secret)
	if err != nil {
		return nil, err
	}

	uri := enr.URI("RDesk")
	fmt.Fprintf(e.stdout, "\nScan this QR code with an authenticator app, or enter the secret by hand.\n\n")
	if err := writeQR(e.stdout, uri); err != nil {
		return nil, err
	}
	fmt.Fprintf(e.stdout, "\n%s\n\nSecret: %s\n\n", uri, enr.SecretBase32())
	fmt.Fprintf(e.stdout, "Recovery codes. Each works once in place of a TOTP code. Store them offline now;\n"+
		"they are not shown again:\n\n")
	for _, c := range enr.RecoveryCodes {
		fmt.Fprintf(e.stdout, "  %s\n", c)
	}
	fmt.Fprintln(e.stdout)

	for attempt := 0; attempt < 3; attempt++ {
		code, err := e.readLine("Enter the 6-digit code from the app to confirm: ")
		if err != nil {
			return nil, err
		}
		if enr.Check(code, time.Now()) {
			return enr, nil
		}
		fmt.Fprintln(e.stderr, "That code is not valid. Check the clock of the phone and try again.")
	}
	return nil, errors.New("TOTP not confirmed; nothing was saved")
}

// writeQR draws the code with half blocks, two modules per character row, light modules as
// blocks: it reads correctly on the usual light-on-dark terminal.
func writeQR(w io.Writer, text string) error {
	code, err := qr.Encode(text, qr.M)
	if err != nil {
		return fmt.Errorf("qr: %w", err)
	}
	const quiet = 2
	light := func(x, y int) bool {
		if x < 0 || y < 0 || x >= code.Size || y >= code.Size {
			return true
		}
		return !code.Black(x, y)
	}
	var b strings.Builder
	for y := -quiet; y < code.Size+quiet; y += 2 {
		for x := -quiet; x < code.Size+quiet; x++ {
			top, bottom := light(x, y), light(x, y+1)
			switch {
			case top && bottom:
				b.WriteString("█")
			case top:
				b.WriteString("▀")
			case bottom:
				b.WriteString("▄")
			default:
				b.WriteString(" ")
			}
		}
		b.WriteString("\n")
	}
	_, err = io.WriteString(w, b.String())
	return err //nolint:wrapcheck // stdout write
}

func newBootstrapCmd(e *env) *cobra.Command {
	var username, orgName, totpSecret string
	cmd := &cobra.Command{
		Use:   "bootstrap",
		Short: "Create an organization and its owner (password from stdin, TOTP confirmed)",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(dev bool, s *app.Services) error {
				if totpSecret != "" && !dev {
					return errors.New("--totp-secret is only allowed with RDESK_ENV=dev")
				}
				exists, err := s.Identity.UserExists(ctx, username)
				if err != nil {
					return err
				}
				if exists {
					return fmt.Errorf("user %s already exists", username)
				}
				pw, err := e.readNewPassword()
				if err != nil {
					return err
				}
				enr, err := e.enroll(username, totpSecret, dev)
				if err != nil {
					return err
				}
				res, err := s.Identity.Bootstrap(ctx, orgName, pw, enr)
				if err != nil {
					return err
				}
				fmt.Fprintf(e.stdout, "Created organization %s (%s) with owner %s (%s).\n", orgName, res.OrgID, username, res.UserID)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&username, "username", "", "owner username (required)")
	cmd.Flags().StringVar(&orgName, "org-name", "", "organization name (required)")
	cmd.Flags().StringVar(&totpSecret, "totp-secret", "", "fixed base32 TOTP secret, only with RDESK_ENV=dev (e2e tests)")
	_ = cmd.MarkFlagRequired("username")
	_ = cmd.MarkFlagRequired("org-name")
	return cmd
}

func newResetPasswordCmd(e *env) *cobra.Command {
	var username string
	cmd := &cobra.Command{
		Use:   "reset-password",
		Short: "Set a new password (from stdin), unlock the account and sign it out everywhere",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				if exists, err := s.Identity.UserExists(ctx, username); err != nil || !exists {
					return errors.Join(err, fmt.Errorf("no user %s", username))
				}
				pw, err := e.readNewPassword()
				if err != nil {
					return err
				}
				if err := s.Identity.ResetPassword(ctx, username, pw); err != nil {
					return err
				}
				fmt.Fprintf(e.stdout, "Password of %s reset; every session was signed out.\n", username)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&username, "username", "", "username (required)")
	_ = cmd.MarkFlagRequired("username")
	return cmd
}

func newResetTOTPCmd(e *env) *cobra.Command {
	var username, totpSecret string
	cmd := &cobra.Command{
		Use:   "reset-totp",
		Short: "Replace the TOTP secret and recovery codes, and sign the user out everywhere",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(dev bool, s *app.Services) error {
				if exists, err := s.Identity.UserExists(ctx, username); err != nil || !exists {
					return errors.Join(err, fmt.Errorf("no user %s", username))
				}
				enr, err := e.enroll(username, totpSecret, dev)
				if err != nil {
					return err
				}
				if err := s.Identity.ResetTOTP(ctx, enr); err != nil {
					return err
				}
				fmt.Fprintf(e.stdout, "TOTP of %s replaced; every session was signed out.\n", username)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&username, "username", "", "username (required)")
	cmd.Flags().StringVar(&totpSecret, "totp-secret", "", "fixed base32 TOTP secret, only with RDESK_ENV=dev")
	_ = cmd.MarkFlagRequired("username")
	return cmd
}

func newRevokeAllCmd(e *env) *cobra.Command {
	var username string
	cmd := &cobra.Command{
		Use:   "revoke-all",
		Short: "Sign the user out of every web session",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				n, err := s.Identity.RevokeAllSessions(ctx, username)
				if err != nil {
					return err
				}
				fmt.Fprintf(e.stdout, "Revoked %d session(s) of %s.\n", n, username)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&username, "username", "", "username (required)")
	_ = cmd.MarkFlagRequired("username")
	return cmd
}
