import type { Session } from '@rdesk/api-client';
import { Button } from '@rdesk/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LoaderCircle, Unplug } from 'lucide-react';
import { toast } from 'sonner';
import { api, errorMessage } from '../lib/api.ts';
import { describeUserAgent, formatDuration } from '../lib/format.ts';
import { queryKeys } from '../lib/query.ts';
import { useNow } from '../lib/use-now.ts';
import { t } from '../strings/index.ts';
import { type DeviceSession, devicesStore } from './store.ts';

async function fetchSession(id: string): Promise<Session | null> {
  const { data } = await api.GET('/v1/sessions/{id}', { params: { path: { id } } });
  return data ?? null;
}

export async function endSession(deviceId: string, sessionId: string) {
  await api.DELETE('/v1/sessions/{id}', { params: { path: { id: sessionId } } });
  devicesStore.getState().clearSession(deviceId, sessionId);
}

/** The session holding a device: state, running clock, browser and a Disconnect button. */
export function SessionPanel({ deviceId, session }: { deviceId: string; session: DeviceSession }) {
  const now = useNow(1000);
  // Fetched when the session appears; its later changes are not pushed (no polling, P11 §5).
  const details = useQuery({ queryKey: queryKeys.session(session.id), queryFn: () => fetchSession(session.id) });
  const disconnect = useMutation({
    mutationFn: () => endSession(deviceId, session.id),
    onSuccess: () => toast.success(t.devices.disconnected),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const s = t.devices.session;
  const startedAt = session.startedAt ?? (details.data ? new Date(details.data.started_at) : null);
  const state = details.data?.state ?? 'unknown';
  const connectionType = details.data?.connection_type ? s.connectionType[details.data.connection_type] : undefined;
  const browser = session.userAgent ? describeUserAgent(session.userAgent) : '';

  return (
    <section
      aria-label={s.heading}
      data-testid="session-panel"
      className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          {s.heading}
        </span>
        <span className="text-muted-foreground" data-testid="session-state">
          {s.state[state] ?? s.state.unknown}
          {connectionType && ` · ${connectionType}`}
          {browser && ` · ${browser}`}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm tabular-nums" data-testid="session-timer">
          <span className="sr-only">{s.duration}: </span>
          {startedAt ? formatDuration(now - startedAt.getTime()) : '–:––'}
        </span>
        <Button variant="destructive" size="sm" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
          {disconnect.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Unplug aria-hidden />}
          {disconnect.isPending ? t.devices.disconnecting : t.devices.disconnect}
        </Button>
      </div>
    </section>
  );
}
