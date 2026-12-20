import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDevices } from '../devices/store.ts';
import { t } from '../strings/index.ts';

/** Shown while the viewer WebSocket is down; the first connection gets a short grace period. */
export function RealtimeBanner() {
  const state = useDevices((s) => s.realtime);
  const [graceOver, setGraceOver] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGraceOver(true), 1500);
    return () => clearTimeout(id);
  }, []);

  const show = state === 'reconnecting' || (state === 'connecting' && graceOver);
  return (
    <div aria-live="polite" className="mx-auto max-w-5xl px-4">
      {show && (
        <div
          role="status"
          data-testid="realtime-banner"
          className="mt-4 flex items-center gap-2 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-sm"
        >
          <LoaderCircle className="size-4 animate-spin text-warning" aria-hidden />
          <span className="font-medium">
            {state === 'reconnecting' ? t.realtime.reconnecting : t.realtime.connecting}
          </span>
          <span className="text-muted-foreground">{t.realtime.reconnectingHint}</span>
        </div>
      )}
    </div>
  );
}
