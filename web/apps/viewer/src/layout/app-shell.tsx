import { TooltipProvider } from '@rdesk/ui';
import { Outlet, useMatch } from 'react-router';
import { useRealtimeDevices } from '../devices/realtime.ts';
import { useDocumentTitle } from '../lib/use-title.ts';
import { t } from '../strings/index.ts';
import { AppHeader } from './app-header.tsx';
import { RealtimeBanner } from './realtime-banner.tsx';

/** Layout of the signed-in app. Owns the viewer WebSocket for as long as the user is signed in. */
export function AppShell() {
  useRealtimeDevices();
  useDocumentTitle(t.appName);
  // The control screen uses the whole window width.
  const wide = useMatch('/devices/:id/session/:sid') !== null;
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-dvh flex-col">
        <AppHeader />
        <RealtimeBanner />
        <main className={wide ? 'w-full flex-1' : 'mx-auto w-full max-w-5xl flex-1 px-4 py-6'}>
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  );
}
