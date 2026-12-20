import type { PresenceState } from '@rdesk/session-core';
import { Badge, type BadgeProps } from '@rdesk/ui';
import { t } from '../strings/index.ts';

const variant: Record<PresenceState, BadgeProps['variant']> = {
  online: 'success',
  sleep: 'warning',
  offline: 'muted',
  unknown: 'dashed',
};

const dot: Record<PresenceState, string> = {
  online: 'bg-success',
  sleep: 'bg-warning',
  offline: 'bg-muted-foreground/60',
  unknown: 'border border-dashed border-muted-foreground',
};

export function StatusBadge({ state }: { state: PresenceState }) {
  return (
    <Badge variant={variant[state]} data-testid="presence-badge" data-state={state}>
      <span className={`size-1.5 rounded-full ${dot[state]}`} aria-hidden />
      {t.devices.status[state]}
    </Badge>
  );
}
