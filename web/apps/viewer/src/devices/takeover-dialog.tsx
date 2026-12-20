import type { ActiveSession } from '@rdesk/api-client';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@rdesk/ui';
import { LoaderCircle, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { OtpInput } from '../components/otp-input.tsx';
import { FormAlert } from '../layout/auth-layout.tsx';
import { errorMessage, isApiError } from '../lib/api.ts';
import { describeUserAgent, formatDateTime, relativeTime } from '../lib/format.ts';
import { t } from '../strings/index.ts';
import { createSession, sessionPath, takeoverSession } from './connect.ts';

export type TakeoverDialogProps = {
  deviceId: string;
  /** The session holding the device, from the 409 reply; null closes the dialog. */
  holder: ActiveSession | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TakeoverDialog({ deviceId, holder, open, onOpenChange }: TakeoverDialogProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<'info' | 'totp'>('info');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(next: boolean) {
    if (!next) {
      setStep('info');
      setCode('');
      setError(null);
    }
    onOpenChange(next);
  }

  async function confirm(totp: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const grant = await takeoverSession(deviceId, totp);
      change(false);
      navigate(sessionPath(deviceId, grant.session_id));
    } catch (err) {
      if (isApiError(err, 'no_active_session')) {
        // The other session ended meanwhile: just start a new one.
        setError(t.conflict.noActiveSession);
        try {
          const result = await createSession(deviceId);
          if (result.kind === 'granted') {
            change(false);
            navigate(sessionPath(deviceId, result.grant.session_id));
            return;
          }
          setError(result.kind === 'unavailable' ? t.devices.reason.unavailable : t.common.unexpectedError);
        } catch (e) {
          setError(errorMessage(e));
        }
      } else if (isApiError(err, 'totp_invalid') || isApiError(err, 'invalid_request')) {
        setError(t.conflict.totpInvalid);
      } else if (isApiError(err, 'device_unavailable')) {
        setError(t.devices.reason.unavailable);
      } else {
        setError(errorMessage(err));
      }
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  const started = holder ? new Date(holder.started_at) : null;
  const errorId = 'takeover-error';
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent closeLabel={t.common.close} data-testid="takeover-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-warning" aria-hidden />
            {t.conflict.title}
          </DialogTitle>
          <DialogDescription>{t.conflict.description}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <dt className="text-muted-foreground">{t.conflict.startedAt}</dt>
          <dd data-testid="holder-started">
            {started ? `${formatDateTime(started)} (${relativeTime(started, Date.now())})` : '–'}
          </dd>
          <dt className="text-muted-foreground">{t.conflict.browser}</dt>
          <dd data-testid="holder-browser" title={holder?.user_agent}>
            {(holder?.user_agent && describeUserAgent(holder.user_agent)) || t.conflict.unknownBrowser}
          </dd>
        </dl>
        {step === 'totp' && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground" id="takeover-explain">
              {t.conflict.takeoverExplain}
            </p>
            {error && <FormAlert id={errorId}>{error}</FormAlert>}
            <OtpInput
              idPrefix="takeover"
              value={code}
              onChange={setCode}
              onComplete={(c) => void confirm(c)}
              disabled={busy}
              invalid={!!error}
              autoFocus
              describedBy={error ? errorId : 'takeover-explain'}
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => change(false)}>
            {t.common.cancel}
          </Button>
          {step === 'info' ? (
            <Button variant="destructive" onClick={() => setStep('totp')}>
              {t.conflict.takeover}
            </Button>
          ) : (
            <Button variant="destructive" disabled={busy || code.length !== 6} onClick={() => void confirm(code)}>
              {busy && <LoaderCircle className="animate-spin" aria-hidden />}
              {busy ? t.conflict.confirming : t.conflict.confirm}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
