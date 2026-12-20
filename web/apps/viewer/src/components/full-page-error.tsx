import { Button } from '@rdesk/ui';
import { t } from '../strings/index.ts';

export function FullPageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
      <p className="text-muted-foreground">{t.common.networkError}</p>
      <Button variant="outline" onClick={onRetry}>
        {t.common.retry}
      </Button>
    </div>
  );
}
