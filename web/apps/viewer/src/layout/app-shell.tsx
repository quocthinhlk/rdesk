import { TooltipProvider } from '@rdesk/ui';
import { Outlet } from 'react-router';
import { useRealtimeDevices } from '../devices/realtime.ts';
import { AppHeader } from './app-header.tsx';
import { RealtimeBanner } from './realtime-banner.tsx';

/** Layout of the signed-in app. Owns the viewer WebSocket for as long as the user is signed in. */
export function AppShell() {
  useRealtimeDevices();
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-dvh flex-col">
        <AppHeader />
        <RealtimeBanner />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  );
}
