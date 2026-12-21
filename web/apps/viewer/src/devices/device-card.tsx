import type { ActiveSession } from '@rdesk/api-client';
import { Button, Card, CardContent, CardFooter, CardHeader, CardTitle } from '@rdesk/ui';
import { useMutation } from '@tanstack/react-query';
import { Laptop, LoaderCircle, MonitorPlay } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../lib/api.ts';
import { formatClock, relativeTime } from '../lib/format.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { useNow } from '../lib/use-now.ts';
import { t } from '../strings/index.ts';
import { createSession, sessionPath } from './connect.ts';
import { SessionPanel } from './session-panel.tsx';
import { SleepGuide } from './sleep-guide.tsx';
import { StatusBadge } from './status-badge.tsx';
import type { DeviceView } from './store.ts';
import { TakeoverDialog } from './takeover-dialog.tsx';

/** Why Connect is disabled, or null when it is enabled. */
export function blockedReason(d: DeviceView): keyof typeof t.devices.reason | null {
  if (d.status === 'pending') return 'pending';
  switch (d.presence.state) {
    case 'online':
      return null;
    case 'sleep':
      return 'sleep';
    case 'offline':
      return 'offline';
    default:
      return 'unknown';
  }
}

export function DeviceCard({ device }: { device: DeviceView }) {
  const navigate = useNavigate();
  const now = useNow(5000);
  const [holder, setHolder] = useState<ActiveSession | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);

  const connect = useMutation({
    mutationFn: () => createSession(device.id),
    onSuccess: (result) => {
      if (result.kind === 'granted') navigate(sessionPath(device.id, result.grant.session_id));
      else if (result.kind === 'busy') {
        setHolder(result.holder);
        setConflictOpen(true);
      } else toast.error(t.devices.reason.unavailable);
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      if (isApiError(err, 'not_found')) void queryClient.invalidateQueries({ queryKey: queryKeys.devices });
    },
  });

  const reason = blockedReason(device);
  const reasonId = `reason-${device.id}`;
  const platform = t.devices.platform[device.platform] ?? device.platform;
  let seen: ReactNode;
  if (device.presence.state === 'online') {
    seen = t.devices.onlineNow;
  } else if (device.presence.state === 'sleep' && device.presence.since) {
    seen = t.devices.sleepSince(formatClock(device.presence.since));
  } else if (device.presence.lastSeen) {
    seen = t.devices.lastSeen(relativeTime(device.presence.lastSeen, now));
  } else {
    seen = t.devices.neverSeen;
  }

  return (
    <Card data-testid="device-card" data-device-id={device.id} aria-labelledby={`name-${device.id}`}>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary" aria-hidden>
          <Laptop className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle id={`name-${device.id}`} className="truncate text-base">
              {device.name}
            </CardTitle>
            <StatusBadge state={device.presence.state} />
            {device.status === 'pending' && <span className="text-xs text-warning">{t.devices.pending}</span>}
          </div>
          <p className="text-sm text-muted-foreground">
            {t.devices.osVersion(platform, device.osVersion)} · {t.devices.agentVersion(device.agentVersion)}
          </p>
          <p className="text-xs text-muted-foreground" data-testid="last-seen">
            {seen}
          </p>
        </div>
      </CardHeader>
      {device.session && (
        <CardContent>
          <SessionPanel deviceId={device.id} session={device.session} />
        </CardContent>
      )}
      <CardFooter className="flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 text-sm text-muted-foreground" id={reasonId} data-testid="connect-reason">
          {reason && <p>{t.devices.reason[reason]}</p>}
          {reason === 'sleep' && <SleepGuide />}
        </div>
        <Button
          onClick={() => connect.mutate()}
          disabled={reason !== null || connect.isPending}
          aria-describedby={reason ? reasonId : undefined}
          className="sm:w-36"
        >
          {connect.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <MonitorPlay aria-hidden />}
          {connect.isPending ? t.devices.connecting : t.devices.connect}
        </Button>
      </CardFooter>
      <TakeoverDialog deviceId={device.id} holder={holder} open={conflictOpen} onOpenChange={setConflictOpen} />
    </Card>
  );
}
