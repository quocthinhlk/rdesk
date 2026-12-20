import { Button } from '@rdesk/ui';
import { LoaderCircle } from 'lucide-react';
import { DeviceCard } from '../devices/device-card.tsx';
import { EmptyState } from '../devices/empty-state.tsx';
import { useDevicesQuery } from '../devices/realtime.ts';
import { useDevices } from '../devices/store.ts';
import { t } from '../strings/index.ts';

export function DevicesPage() {
  const query = useDevicesQuery();
  const order = useDevices((s) => s.order);
  const devices = useDevices((s) => s.devices);
  const loaded = useDevices((s) => s.loaded);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">{t.devices.title}</h1>
      {!loaded && query.isPending && (
        <div className="flex justify-center py-12" role="status">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
          <span className="sr-only">{t.common.loading}</span>
        </div>
      )}
      {!loaded && query.isError && (
        <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
          <p className="text-muted-foreground">{t.devices.loadFailed}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            {t.common.retry}
          </Button>
        </div>
      )}
      {loaded && order.length === 0 && <EmptyState />}
      {order.map((id) => {
        const d = devices[id];
        return d ? <DeviceCard key={id} device={d} /> : null;
      })}
    </div>
  );
}
