package main

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/google/uuid"
	"github.com/spf13/cobra"

	"github.com/quocthinhlk/rdesk/server/internal/app"
	devicessvc "github.com/quocthinhlk/rdesk/server/internal/devices/service"
)

// orgFor picks the organization a command works on: the --org flag (an organization ID, or the username
// of the account whose organization it is), or else the only organization.
func orgFor(ctx context.Context, s *app.Services, flag string) (uuid.UUID, error) {
	if flag != "" {
		if id, err := uuid.Parse(flag); err == nil {
			return id, nil
		}
		id, err := s.Identity.OrgOfUser(ctx, flag)
		if err != nil {
			return uuid.Nil, fmt.Errorf("--org %q: %w", flag, err)
		}
		return id, nil
	}
	o, err := s.Tenancy.SoleOrg(ctx)
	if err != nil {
		return uuid.Nil, err //nolint:wrapcheck // apperr message is for the operator
	}
	return o.ID, nil
}

func parseID(s string) (uuid.UUID, error) {
	id, err := uuid.Parse(s)
	if err != nil {
		return uuid.Nil, fmt.Errorf("%q is not a UUID", s)
	}
	return id, nil
}

// parseTTL reads "never", a Go duration ("90m", "24h") or whole days ("7d").
func parseTTL(s string) (*time.Duration, error) {
	s = strings.TrimSpace(s)
	if s == "never" {
		return nil, nil //nolint:nilnil // nil means no expiry
	}
	if days, ok := strings.CutSuffix(s, "d"); ok {
		n, err := strconv.Atoi(days)
		if err != nil || n < 1 {
			return nil, fmt.Errorf("--ttl %q: want never, a duration such as 24h, or days such as 7d", s)
		}
		d := time.Duration(n) * 24 * time.Hour
		return &d, nil
	}
	d, err := time.ParseDuration(s)
	if err != nil || d <= 0 {
		return nil, fmt.Errorf("--ttl %q: want never, a duration such as 24h, or days such as 7d", s)
	}
	return &d, nil
}

func formatTime(t *time.Time) string {
	if t == nil {
		return "-"
	}
	return t.UTC().Format("2006-01-02 15:04:05Z")
}

func newTokenCmd(e *env) *cobra.Command {
	token := &cobra.Command{Use: "token", Short: "Manage enrollment tokens"}
	token.AddCommand(newTokenCreateCmd(e), newTokenListCmd(e), newTokenRevokeCmd(e))
	return token
}

func newTokenCreateCmd(e *env) *cobra.Command {
	var label, ttl, org string
	var maxUses int
	var requireApproval bool
	cmd := &cobra.Command{
		Use:   "create",
		Short: "Create an enrollment token; it is printed once and only its hash is stored",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			d, err := parseTTL(ttl)
			if err != nil {
				return err
			}
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				orgID, err := orgFor(ctx, s, org)
				if err != nil {
					return err
				}
				owner, err := s.Tenancy.OrgOwner(ctx, orgID)
				if err != nil {
					return fmt.Errorf("organization %s has no owner: %w", orgID, err)
				}
				tok, t, err := s.Devices.CreateToken(ctx, devicessvc.CreateTokenParams{
					OrgID: orgID, CreatedBy: owner, Label: label, TTL: d, MaxUses: maxUses, RequireApproval: requireApproval,
				}, devicessvc.CLIActor())
				if err != nil {
					return err //nolint:wrapcheck // apperr message is for the operator
				}
				// Details to stderr, the token alone to stdout: TOKEN=$(server admin token create ...) works.
				fmt.Fprintf(e.stderr, "Token %s created. Expires: %s. Uses: %d. Approval required: %t.\n"+
					"This is the only time the token is shown.\n", t.ID, formatTime(t.ExpiresAt), *t.MaxUses, t.RequireApproval)
				fmt.Fprintln(e.stdout, tok)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&label, "label", "", "a note to recognize the token later")
	cmd.Flags().StringVar(&ttl, "ttl", "1h", "lifetime: never, a duration (24h) or days (7d)")
	cmd.Flags().IntVar(&maxUses, "max-uses", 1, "how many devices may enroll with the token")
	cmd.Flags().BoolVar(&requireApproval, "require-approval", false, "enrolled devices stay pending until admin device approve")
	cmd.Flags().StringVar(&org, "org", "", "organization ID or username (default: the only organization)")
	return cmd
}

func newTokenListCmd(e *env) *cobra.Command {
	var org string
	cmd := &cobra.Command{
		Use:   "list",
		Short: "List enrollment tokens (the tokens themselves are never shown)",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				orgID, err := orgFor(ctx, s, org)
				if err != nil {
					return err
				}
				tokens, err := s.Devices.ListTokens(ctx, orgID)
				if err != nil {
					return err //nolint:wrapcheck // already prefixed
				}
				w := tabwriter.NewWriter(e.stdout, 0, 4, 2, ' ', 0)
				fmt.Fprintln(w, "ID\tLABEL\tUSES\tEXPIRES\tAPPROVAL\tREVOKED\tCREATED")
				for _, t := range tokens {
					fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%t\t%s\t%s\n", t.ID, t.Label, uses(t), formatTime(t.ExpiresAt),
						t.RequireApproval, formatTime(t.RevokedAt), t.CreatedAt.UTC().Format("2006-01-02 15:04:05Z"))
				}
				return w.Flush() //nolint:wrapcheck // stdout write
			})
		},
	}
	cmd.Flags().StringVar(&org, "org", "", "organization ID or username (default: the only organization)")
	return cmd
}

func uses(t devicessvc.EnrollmentToken) string {
	if t.MaxUses == nil {
		return fmt.Sprintf("%d/unlimited", t.UsedCount)
	}
	return fmt.Sprintf("%d/%d", t.UsedCount, *t.MaxUses)
}

func newTokenRevokeCmd(e *env) *cobra.Command {
	var org string
	cmd := &cobra.Command{
		Use:   "revoke <id>",
		Short: "Revoke an enrollment token and the access of the devices it enrolled",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			ctx := cmd.Context()
			id, err := parseID(args[0])
			if err != nil {
				return err
			}
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				orgID, err := orgFor(ctx, s, org)
				if err != nil {
					return err
				}
				if err := s.Devices.RevokeToken(ctx, orgID, id, devicessvc.CLIActor()); err != nil {
					return err //nolint:wrapcheck // apperr message is for the operator
				}
				fmt.Fprintf(e.stdout, "Token %s revoked. Devices enrolled with it lost their access (ADR-0016).\n", id)
				return nil
			})
		},
	}
	cmd.Flags().StringVar(&org, "org", "", "organization ID or username (default: the only organization)")
	return cmd
}

func newDeviceCmd(e *env) *cobra.Command {
	device := &cobra.Command{Use: "device", Short: "Manage devices"}
	device.AddCommand(newDeviceListCmd(e), newDeviceApproveCmd(e), newDeviceRenameCmd(e), newDeviceRevokeCmd(e))
	return device
}

func newDeviceListCmd(e *env) *cobra.Command {
	var org string
	cmd := &cobra.Command{
		Use:   "list",
		Short: "List devices",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			ctx := cmd.Context()
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				orgID, err := orgFor(ctx, s, org)
				if err != nil {
					return err
				}
				ds, err := s.Devices.ListDevices(ctx, orgID)
				if err != nil {
					return err //nolint:wrapcheck // already prefixed
				}
				w := tabwriter.NewWriter(e.stdout, 0, 4, 2, ' ', 0)
				fmt.Fprintln(w, "ID\tNAME\tSTATUS\tPLATFORM\tOS\tAGENT\tENROLLED\tLAST SEEN")
				for _, d := range ds {
					fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n", d.ID, d.Name, d.Status, d.Platform, d.OSVersion,
						d.AgentVersion, d.CreatedAt.UTC().Format("2006-01-02 15:04:05Z"), formatTime(d.LastSeenAt))
				}
				return w.Flush() //nolint:wrapcheck // stdout write
			})
		},
	}
	cmd.Flags().StringVar(&org, "org", "", "organization ID or username (default: the only organization)")
	return cmd
}

// deviceAction builds approve, rename and revoke: parse the ID, resolve the organization, run fn.
func deviceAction(e *env, use, short string, args cobra.PositionalArgs, fn func(ctx context.Context, e *env, s *app.Services, org, id uuid.UUID, rest []string) error) *cobra.Command {
	var org string
	cmd := &cobra.Command{
		Use: use, Short: short, Args: args,
		RunE: func(cmd *cobra.Command, args []string) error {
			ctx := cmd.Context()
			id, err := parseID(args[0])
			if err != nil {
				return err
			}
			return withServices(ctx, e, func(_ bool, s *app.Services) error {
				orgID, err := orgFor(ctx, s, org)
				if err != nil {
					return err
				}
				return fn(ctx, e, s, orgID, id, args[1:])
			})
		},
	}
	cmd.Flags().StringVar(&org, "org", "", "organization ID or username (default: the only organization)")
	return cmd
}

func newDeviceApproveCmd(e *env) *cobra.Command {
	return deviceAction(e, "approve <id>", "Approve a pending device", cobra.ExactArgs(1),
		func(ctx context.Context, e *env, s *app.Services, org, id uuid.UUID, _ []string) error {
			d, err := s.Devices.Approve(ctx, org, id, devicessvc.CLIActor())
			if err != nil {
				return err //nolint:wrapcheck // apperr message is for the operator
			}
			fmt.Fprintf(e.stdout, "Device %s (%s) approved.\n", d.ID, d.Name)
			return nil
		})
}

func newDeviceRenameCmd(e *env) *cobra.Command {
	return deviceAction(e, "rename <id> <name>", "Rename a device", cobra.ExactArgs(2),
		func(ctx context.Context, e *env, s *app.Services, org, id uuid.UUID, rest []string) error {
			d, err := s.Devices.Rename(ctx, org, id, rest[0], devicessvc.CLIActor())
			if err != nil {
				return err //nolint:wrapcheck // apperr message is for the operator
			}
			fmt.Fprintf(e.stdout, "Device %s is now called %q.\n", d.ID, d.Name)
			return nil
		})
}

func newDeviceRevokeCmd(e *env) *cobra.Command {
	return deviceAction(e, "revoke <id>", "Revoke a device for good; it must enroll again with a new token", cobra.ExactArgs(1),
		func(ctx context.Context, e *env, s *app.Services, org, id uuid.UUID, _ []string) error {
			d, err := s.Devices.Revoke(ctx, org, id, devicessvc.CLIActor())
			if err != nil {
				return err //nolint:wrapcheck // apperr message is for the operator
			}
			fmt.Fprintf(e.stdout, "Device %s (%s) revoked: it can no longer authenticate.\n", d.ID, d.Name)
			return nil
		})
}
