import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@rdesk/ui';
import { useMutation } from '@tanstack/react-query';
import { LoaderCircle, MonitorX, Unplug } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useDevicesQuery } from '../devices/realtime.ts';
import { endSession } from '../devices/session-panel.tsx';
import { useDevices } from '../devices/store.ts';
import { errorMessage } from '../lib/api.ts';
import { t } from '../strings/index.ts';

/** Placeholder for the control screen (P13): shows the session and lets the user end it. */
export function SessionPage() {
  const { id = '', sid = '' } = useParams();
  const navigate = useNavigate();
  useDevicesQuery();
  const device = useDevices((s) => s.devices[id]);
  const loaded = useDevices((s) => s.loaded);
  // The presence event drops the session once it ends (disconnect, takeover, timeout).
  const ended = loaded && device?.session?.id !== sid;

  const disconnect = useMutation({
    mutationFn: () => endSession(id, sid),
    onSuccess: () => {
      toast.success(t.devices.disconnected);
      navigate('/devices');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle>{device?.name ?? t.session.title}</CardTitle>
        <CardDescription className="font-mono text-xs">{t.session.sessionId(sid)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
        <MonitorX className="size-10 text-muted-foreground" aria-hidden />
        <p className="text-muted-foreground" data-testid="session-placeholder">
          {ended ? t.session.ended : t.session.placeholder}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/devices">{t.header.backToDevices}</Link>
          </Button>
          {!ended && (
            <Button variant="destructive" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
              {disconnect.isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Unplug aria-hidden />}
              {t.devices.disconnect}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
