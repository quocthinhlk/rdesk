import { Button } from '@rdesk/ui';
import { Link } from 'react-router';
import { t } from '../strings/index.ts';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.notFound.title}</h1>
      <Button variant="outline" asChild>
        <Link to="/">{t.notFound.home}</Link>
      </Button>
    </main>
  );
}
