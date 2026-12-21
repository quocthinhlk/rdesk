import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@rdesk/ui';
import { LoaderCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { landing } from '../auth/guards.tsx';
import { useMe } from '../auth/me.ts';
import { Field } from '../components/field.tsx';
import { FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { minPasswordLength } from '../lib/password.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { t } from '../strings/index.ts';

/** Change one's own password; forced while must_change_password is set. */
export function ChangePasswordPage() {
  const me = useMe();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const forced = me.data?.user.must_change_password ?? false;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (next.length < minPasswordLength) return setError(t.password.tooShort(minPasswordLength));
    if (next !== confirm) return setError(t.password.mismatch);
    if (next === current) return setError(t.password.sameAsOld);
    setBusy(true);
    setError(null);
    try {
      await api.POST('/v1/me/password', { body: { current_password: current, new_password: next } });
      const { data } = await api.GET('/v1/me');
      queryClient.setQueryData(queryKeys.me, data ?? null);
      toast.success(t.password.done);
      if (data) navigate(landing(data), { replace: true });
    } catch (err) {
      setError(isApiError(err, 'wrong_password') ? t.password.wrongCurrent : errorMessage(err));
    } finally {
      setBusy(false);
      setCurrent('');
      setNext('');
      setConfirm('');
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">{t.password.title}</CardTitle>
        <CardDescription>{forced ? t.password.forced : t.password.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          {error && <FormAlert id="password-error">{error}</FormAlert>}
          <Field id="current-password" label={t.password.current}>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </Field>
          <Field id="new-password" label={t.password.next}>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </Field>
          <Field id="confirm-password" label={t.password.confirm}>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={busy || !current || !next || !confirm}>
            {busy && <LoaderCircle className="animate-spin" aria-hidden />}
            {t.password.submit}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
