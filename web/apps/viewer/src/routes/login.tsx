import { Button, Input, Label } from '@rdesk/ui';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { FromState } from '../auth/guards.tsx';
import { clearNotice } from '../auth/notice.ts';
import { AuthLayout, FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { t } from '../strings/index.ts';

type Failure = { kind: 'credentials' } | { kind: 'rateLimited'; until: number } | { kind: 'other'; message: string };

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as FromState | null) ?? {};
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [failures, setFailures] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => clearNotice(), []);

  // Count down while rate limited.
  const limitedFor = failure?.kind === 'rateLimited' ? Math.max(0, Math.ceil((failure.until - now) / 1000)) : 0;
  useEffect(() => {
    if (failure?.kind !== 'rateLimited') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [failure]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || limitedFor > 0) return;
    setBusy(true);
    setFailure(null);
    try {
      await api.POST('/v1/auth/login', { body: { email: email.trim(), password } });
      navigate('/login/totp', { state: { from: state.from } satisfies FromState });
    } catch (err) {
      setPassword('');
      if (isApiError(err, 'invalid_credentials') || isApiError(err, 'invalid_request')) {
        setFailure({ kind: 'credentials' });
        setFailures((n) => n + 1);
      } else if (isApiError(err, 'rate_limited')) {
        setNow(Date.now());
        setFailure({ kind: 'rateLimited', until: Date.now() + (err.retryAfter ?? 60) * 1000 });
      } else {
        setFailure({ kind: 'other', message: errorMessage(err) });
      }
    } finally {
      setBusy(false);
    }
  }

  const errorId = 'login-error';
  const message =
    failure?.kind === 'credentials'
      ? t.login.invalidCredentials
      : failure?.kind === 'rateLimited'
        ? t.common.rateLimited(limitedFor || undefined)
        : failure?.kind === 'other'
          ? failure.message
          : null;

  return (
    <AuthLayout title={t.login.title} subtitle={t.login.subtitle}>
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {state.notice === 'expired' && !failure && <FormAlert tone="info">{t.login.sessionExpired}</FormAlert>}
        {state.notice === 'signedOut' && !failure && <FormAlert tone="info">{t.login.signedOut}</FormAlert>}
        {message && <FormAlert id={errorId}>{message}</FormAlert>}
        {failure?.kind === 'credentials' && failures >= 3 && <FormAlert tone="info">{t.login.lockHint}</FormAlert>}
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t.login.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={failure?.kind === 'credentials' || undefined}
            aria-describedby={message ? errorId : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.login.password}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={failure?.kind === 'credentials' || undefined}
            aria-describedby={message ? errorId : undefined}
          />
        </div>
        <Button type="submit" disabled={busy || limitedFor > 0 || !email || !password} className="mt-1">
          {busy && <LoaderCircle className="animate-spin" aria-hidden />}
          {busy ? t.login.submitting : t.login.submit}
        </Button>
      </form>
    </AuthLayout>
  );
}
