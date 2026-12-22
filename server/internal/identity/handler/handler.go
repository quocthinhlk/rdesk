// Package handler exposes the identity service over REST: login, TOTP, logout, /v1/me, and the
// RequireSession middleware for every other operation.
package handler

import (
	"context"
	"net/http"
	"strings"

	api "github.com/quocthinhlk/rdesk/server/gen/api"
	"github.com/quocthinhlk/rdesk/server/internal/identity/service"
	"github.com/quocthinhlk/rdesk/server/internal/platform/apperr"
	"github.com/quocthinhlk/rdesk/server/internal/platform/authz"
	"github.com/quocthinhlk/rdesk/server/internal/platform/httpx"
)

// CookieName is the session cookie (CLAUDE.md §7.1). The __Host- prefix makes the browser refuse
// it unless it is Secure, has Path=/ and no Domain.
const CookieName = "__Host-rdesk_session"

// sessionCookie is a browser-session cookie (no Max-Age): closing the browser on the company
// laptop drops it, and the server enforces idle and absolute expiry anyway.
func sessionCookie(token string) string {
	return (&http.Cookie{
		Name: CookieName, Value: token, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode,
	}).String()
}

func clearedCookie() string {
	return (&http.Cookie{
		Name: CookieName, Value: "", Path: "/", MaxAge: -1, Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode,
	}).String()
}

// Handler implements the identity operations of the strict server.
type Handler struct {
	svc *service.Service
}

// New returns the handler.
func New(svc *service.Service) *Handler { return &Handler{svc: svc} }

type metaKey struct{}

func metaFrom(ctx context.Context) service.RequestMeta {
	m, _ := ctx.Value(metaKey{}).(service.RequestMeta)
	return m
}

// publicOps need no session.
var publicOps = map[string]bool{
	"Login": true, "RecoverPassword": true, "PreviewEnrollment": true, "EnrollDevice": true,
	"GetHealth": true, "GetReadiness": true, "ListNews": true,
}

// preMFAOps accept a session that has passed the password but not the TOTP step.
var preMFAOps = map[string]bool{"VerifyTotp": true, "BeginTotpSetup": true, "ConfirmTotpSetup": true, "Logout": true}

// accountOps concern the signed-in account itself: every signed-in user may call them, even while
// a password change is pending.
var accountOps = map[string]bool{"GetMe": true, "ChangePassword": true, "Logout": true}

// isAdminOp: the platform administration operations (ADR-0015).
func isAdminOp(operationID string) bool { return strings.HasPrefix(operationID, "Admin") }

var errForbidden = apperr.New(apperr.KindForbidden, "forbidden", "Not allowed for this account.")

// authorize applies the account rules to a session that passed MFA: a pending password change
// allows only accountOps; admin operations need the platform administrator, who may use nothing
// else (no devices, tokens or sessions).
func authorize(p authz.Principal, operationID string) error {
	switch {
	case accountOps[operationID]:
		return nil
	case p.MustChangePassword:
		return service.ErrPasswordChangeRequired
	case isAdminOp(operationID) != p.PlatformAdmin:
		return errForbidden
	}
	return nil
}

// Authenticator resolves session tokens; *service.Service implements it.
type Authenticator interface {
	Authenticate(ctx context.Context, token string) (authz.Principal, error)
}

// RequireSession is a strict middleware. It loads the session from the cookie, refuses sessions
// that have not passed MFA (except on the TOTP and logout steps), and puts the principal, with its
// user and organization, in the context.
func RequireSession(auth Authenticator) api.StrictMiddlewareFunc {
	return func(f api.StrictHandlerFunc, operationID string) api.StrictHandlerFunc {
		return func(ctx context.Context, w http.ResponseWriter, r *http.Request, req any) (any, error) {
			ctx = context.WithValue(ctx, metaKey{}, service.RequestMeta{IP: httpx.ClientIP(ctx), UserAgent: r.UserAgent()})
			if publicOps[operationID] {
				return f(ctx, w, r, req)
			}
			c, err := r.Cookie(CookieName)
			if err != nil {
				return nil, apperr.ErrUnauthenticated
			}
			p, err := auth.Authenticate(ctx, c.Value)
			if err != nil {
				return nil, err //nolint:wrapcheck // apperr passes through
			}
			switch {
			case preMFAOps[operationID] && !p.MFAPassed:
			case !p.MFAPassed:
				return nil, apperr.ErrUnauthenticated
			default:
				if err := authorize(p, operationID); err != nil {
					return nil, err
				}
			}
			return f(authz.WithPrincipal(ctx, p), w, r, req)
		}
	}
}

func principal(ctx context.Context) (authz.Principal, error) {
	p, ok := authz.FromContext(ctx)
	if !ok {
		return authz.Principal{}, apperr.ErrUnauthenticated
	}
	return p, nil
}

// Login implements POST /v1/auth/login.
func (h *Handler) Login(ctx context.Context, req api.LoginRequestObject) (api.LoginResponseObject, error) {
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	res, err := h.svc.Login(ctx, req.Body.Username, req.Body.Password, metaFrom(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	cookie := sessionCookie(res.Token)
	return api.Login200JSONResponse{
		Body:    api.LoginResponse{MfaRequired: true, TotpSetupRequired: res.TOTPSetupRequired},
		Headers: api.Login200ResponseHeaders{SetCookie: &cookie},
	}, nil
}

// VerifyTotp implements POST /v1/auth/totp.
func (h *Handler) VerifyTotp(ctx context.Context, req api.VerifyTotpRequestObject) (api.VerifyTotpResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if req.Body == nil {
		return nil, apperr.Invalid("Missing body.")
	}
	tok, me, err := h.svc.VerifySecondFactor(ctx, p, strings.TrimSpace(req.Body.Code), metaFrom(ctx))
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	cookie := sessionCookie(tok.Token)
	return api.VerifyTotp200JSONResponse{Body: toAPI(me), Headers: api.VerifyTotp200ResponseHeaders{SetCookie: &cookie}}, nil
}

// Logout implements POST /v1/auth/logout.
func (h *Handler) Logout(ctx context.Context, _ api.LogoutRequestObject) (api.LogoutResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.svc.Logout(ctx, p, metaFrom(ctx)); err != nil {
		return nil, err //nolint:wrapcheck // already prefixed
	}
	cookie := clearedCookie()
	return api.Logout204Response{Headers: api.Logout204ResponseHeaders{SetCookie: &cookie}}, nil
}

// GetMe implements GET /v1/me.
func (h *Handler) GetMe(ctx context.Context, _ api.GetMeRequestObject) (api.GetMeResponseObject, error) {
	p, err := principal(ctx)
	if err != nil {
		return nil, err
	}
	me, err := h.svc.Me(ctx, p)
	if err != nil {
		return nil, err //nolint:wrapcheck // apperr passes through
	}
	return api.GetMe200JSONResponse(toAPI(me)), nil
}

func toAPI(me service.Me) api.Me {
	var out api.Me
	out.User.Id = me.UserID
	out.User.Username = me.Username
	out.User.Email = me.Email
	out.User.IsPlatformAdmin = me.PlatformAdmin
	out.User.MustChangePassword = me.MustChangePassword
	out.Org.Id = me.OrgID
	out.Org.Name = me.OrgName
	return out
}
