import { Button, Input, Label } from '@rdesk/ui';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { type FromState, landing } from '../auth/guards.tsx';
import { OtpInput } from '../components/otp-input.tsx';
import { AuthLayout, FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { t } from '../strings/index.ts';

const recoveryPattern = /^[A-Za-z2-7]{4}(-?[A-Za-z2-7]{4}){3}$/;

export function TotpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as FromState | null)?.from;
  const [mode, setMode] = useState<'totp' | 'recovery'>('totp');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify(value: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.POST('/v1/auth/totp', { body: { code: value } });
      queryClient.setQueryData(queryKeys.me, data ?? null);
      const target = data ? landing(data) : '/';
      navigate(from && target === '/devices' ? from : target, { replace: true });
    } catch (err) {
      if (isApiError(err, 'totp_setup_required')) {
        navigate('/login/totp-setup', { replace: true, state: { from } satisfies FromState });
        return;
      }
      if (isApiError(err, 'unauthenticated')) {
        // The 5-minute password step expired, or this page was opened directly.
        navigate('/login', { replace: true, state: { from, notice: 'expired' } satisfies FromState });
        return;
      }
      if (isApiError(err, 'totp_invalid') || isApiError(err, 'invalid_request')) {
        setError(mode === 'totp' ? t.totp.invalid : t.totp.recoveryInvalid);
      } else {
        setError(errorMessage(err));
      }
      setCode('');
      setBusy(false);
    }
  }

  function onRecoverySubmit(e: FormEvent) {
    e.preventDefault();
    const value = recovery.trim();
    if (!recoveryPattern.test(value)) {
      setError(t.totp.recoveryInvalid);
      return;
    }
    void verify(value);
  }

  function switchMode() {
    setMode(mode === 'totp' ? 'recovery' : 'totp');
    setError(null);
    setCode('');
    setRecovery('');
  }

  const errorId = 'totp-error';
  return (
    <AuthLayout title={t.totp.title} subtitle={mode === 'totp' ? t.totp.subtitle : t.totp.recoveryHint}>
      <div className="flex flex-col gap-4">
        {error && <FormAlert id={errorId}>{error}</FormAlert>}
        {mode === 'totp' ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === 6) void verify(code);
            }}
          >
            <OtpInput
              idPrefix="totp"
              value={code}
              onChange={setCode}
              onComplete={(c) => void verify(c)}
              disabled={busy}
              invalid={!!error}
              autoFocus
              {...(error ? { describedBy: errorId } : {})}
            />
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              {busy ? t.totp.verifying : t.totp.submit}
            </Button>
          </form>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={onRecoverySubmit} noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="recovery">{t.totp.recoveryLabel}</Label>
              <Input
                id="recovery"
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t.totp.recoveryPlaceholder}
                className="font-mono"
                autoFocus
                value={recovery}
                onChange={(e) => setRecovery(e.target.value)}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? errorId : undefined}
              />
            </div>
            <Button type="submit" disabled={busy || !recovery.trim()}>
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              {busy ? t.totp.verifying : t.totp.submit}
            </Button>
          </form>
        )}
        <div className="flex flex-col items-center gap-1 text-sm">
          <Button variant="link" size="sm" onClick={switchMode}>
            {mode === 'totp' ? t.totp.useRecovery : t.totp.useTotp}
          </Button>
          <Button variant="link" size="sm" className="text-muted-foreground" asChild>
            <Link to="/login" replace>
              {t.totp.backToLogin}
            </Link>
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}
