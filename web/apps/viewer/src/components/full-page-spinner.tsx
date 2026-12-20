import { LoaderCircle } from 'lucide-react';
import { t } from '../strings/index.ts';

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
      <span className="sr-only">{t.common.loading}</span>
    </div>
  );
}
