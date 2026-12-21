import { Button } from '@rdesk/ui';
import { MonitorSmartphone } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../strings/index.ts';

/** Public home page: a welcome, the login button and the forgot-password link. */
export function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <MonitorSmartphone className="size-7" aria-hidden />
      </span>
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t.home.welcome}</h1>
        <p className="text-muted-foreground">{t.home.intro}</p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <Button size="lg" asChild>
          <Link to="/login">{t.home.login}</Link>
        </Button>
        <Button variant="link" size="sm" className="text-muted-foreground" asChild>
          <Link to="/forgot-password">{t.home.forgot}</Link>
        </Button>
      </div>
    </main>
  );
}
