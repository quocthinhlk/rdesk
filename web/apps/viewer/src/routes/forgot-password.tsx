import { Button, Input } from '@rdesk/ui';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { Field } from '../components/field.tsx';
import { AuthLayout, FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { minPasswordLength } from '../lib/password.ts';
import { t } from '../strings/index.ts';

const recoveryPattern = /^[A-Za-z2-7]{4}(-?[A-Za-z2-7]{4}){3}$/;

/** Forgot password: username, one recovery code and a new password (ADR-0015). */
export function ForgotPasswordPage() {
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const recovery = code.trim();
    if (!recoveryPattern.test(recovery)) return setError(t.forgot.invalid);
    if (next.length < minPasswordLength) return setError(t.password.tooShort(minPasswordLength));
    if (next !== confirm) return setError(t.password.mismatch);
    setBusy(true);
    setError(null);
    try {
      await api.POST('/v1/auth/recover', {
        body: { username: username.trim(), recovery_code: recovery, new_password: next },
      });
      setDone(true);
    } catch (err) {
      setError(isApiError(err, 'invalid_recovery') ? t.forgot.invalid : errorMessage(err));
    } finally {
      setBusy(false);
      setNext('');
      setConfirm('');
    }
  }

  const errorId = 'forgot-error';
  return (
    <AuthLayout title={t.forgot.title} subtitle={t.forgot.subtitle}>
      {done ? (
        <div className="flex flex-col gap-4">
          <FormAlert tone="info">{t.forgot.done}</FormAlert>
          <Button asChild>
            <Link to="/login" replace>
              {t.forgot.backToLogin}
            </Link>
          </Button>
        </div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          {error && <FormAlert id={errorId}>{error}</FormAlert>}
          <Field id="username" label={t.forgot.username}>
            <Input
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </Field>
          <Field id="recovery" label={t.forgot.recovery}>
            <Input
              id="recovery"
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
              placeholder={t.totp.recoveryPlaceholder}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <Field id="new-password" label={t.forgot.newPassword}>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </Field>
          <Field id="confirm-password" label={t.forgot.confirm}>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={busy || !username || !code || !next || !confirm}>
            {busy && <LoaderCircle className="animate-spin" aria-hidden />}
            {t.forgot.submit}
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t.forgot.noCodes}</p>
          <Button variant="link" size="sm" className="text-muted-foreground" asChild>
            <Link to="/login">{t.forgot.backToLogin}</Link>
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
