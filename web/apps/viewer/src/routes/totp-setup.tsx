import type { Me, TotpSetup } from '@rdesk/api-client';
import { Button } from '@rdesk/ui';
import { Download, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { type FromState, landing } from '../auth/guards.tsx';
import { CopyButton } from '../components/copy-button.tsx';
import { OtpInput } from '../components/otp-input.tsx';
import { AuthLayout, FormAlert } from '../layout/auth-layout.tsx';
import { api, errorMessage, isApiError } from '../lib/api.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { t } from '../strings/index.ts';

type Phase =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'scan'; setup: TotpSetup }
  | { kind: 'codes'; codes: string[]; me: Me };

/** First sign-in of an account without TOTP: scan, confirm with a code, save the recovery codes. */
export function TotpSetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as FromState | null)?.from;
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  function expired() {
    navigate('/login', { replace: true, state: { from, notice: 'expired' } satisfies FromState });
  }

  async function begin() {
    setPhase({ kind: 'loading' });
    try {
      const { data } = await api.POST('/v1/auth/totp/setup');
      if (data) setPhase({ kind: 'scan', setup: data });
    } catch (err) {
      if (isApiError(err, 'unauthenticated')) return expired();
      if (isApiError(err, 'totp_already_enabled')) {
        navigate('/login/totp', { replace: true, state: { from } satisfies FromState });
        return;
      }
      setPhase({ kind: 'failed', message: errorMessage(err) });
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, a second request would replace the secret being scanned
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void begin();
  }, []);

  async function confirm(value: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.POST('/v1/auth/totp/setup/confirm', { body: { code: value } });
      // `me` is only stored after the codes are saved: storing it now would leave this page.
      if (data) setPhase({ kind: 'codes', codes: data.recovery_codes, me: data.me });
    } catch (err) {
      if (isApiError(err, 'unauthenticated')) return expired();
      setError(isApiError(err, 'totp_invalid') ? t.totp.invalid : errorMessage(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  function finish(me: Me) {
    queryClient.setQueryData(queryKeys.me, me);
    const target = landing(me);
    navigate(from && target === '/devices' ? from : target, { replace: true });
  }

  if (phase.kind === 'codes') {
    return <RecoveryCodes codes={phase.codes} onDone={() => finish(phase.me)} />;
  }

  const errorId = 'totp-setup-error';
  return (
    <AuthLayout title={t.totpSetup.title} subtitle={t.totpSetup.subtitle}>
      <div className="flex flex-col gap-4">
        {phase.kind === 'loading' && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            {t.totpSetup.loading}
          </div>
        )}
        {phase.kind === 'failed' && (
          <>
            <FormAlert>{`${t.totpSetup.loadFailed} ${phase.message}`}</FormAlert>
            <Button variant="outline" onClick={() => void begin()}>
              {t.common.retry}
            </Button>
          </>
        )}
        {phase.kind === 'scan' && (
          <>
            <p className="text-sm">{t.totpSetup.step1}</p>
            <img
              src={`data:image/png;base64,${phase.setup.qr_png}`}
              alt={phase.setup.otpauth_uri}
              className="mx-auto size-48 rounded-md bg-white p-2 [image-rendering:pixelated]"
              data-testid="totp-qr"
            />
            <div className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground">{t.totpSetup.manual}</p>
              <div className="flex items-center gap-2">
                <code
                  className="flex-1 break-all rounded-md bg-muted px-2 py-1 font-mono text-xs"
                  data-testid="totp-secret"
                >
                  {phase.setup.secret}
                </code>
                <CopyButton text={phase.setup.secret} />
              </div>
            </div>
            <p className="text-sm">{t.totpSetup.step2}</p>
            {error && <FormAlert id={errorId}>{error}</FormAlert>}
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.length === 6) void confirm(code);
              }}
            >
              <OtpInput
                idPrefix="setup"
                value={code}
                onChange={setCode}
                onComplete={(c) => void confirm(c)}
                disabled={busy}
                invalid={!!error}
                {...(error ? { describedBy: errorId } : {})}
              />
              <Button type="submit" disabled={busy || code.length !== 6}>
                {busy && <LoaderCircle className="animate-spin" aria-hidden />}
                {busy ? t.totp.verifying : t.totp.submit}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const text = codes.join('\n');
  function download() {
    const blob = new Blob([`${t.totpSetup.fileHeader}\n\n${text}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rdesk-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <AuthLayout title={t.totpSetup.codesTitle} subtitle={t.totpSetup.codesSubtitle}>
      <div className="flex flex-col gap-4">
        <ol className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 font-mono text-sm" data-testid="recovery-codes">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <div className="flex gap-2">
          <CopyButton text={text} withLabel />
          <Button variant="outline" className="flex-1" onClick={download}>
            <Download aria-hidden />
            {t.totpSetup.download}
          </Button>
        </div>
        <Button onClick={onDone}>{t.totpSetup.saved}</Button>
      </div>
    </AuthLayout>
  );
}
