import { TooltipProvider } from '@rdesk/ui';
import { Outlet } from 'react-router';
import { AppHeader } from './app-header.tsx';

/** Layout of the signed-in pages that need no device presence: account and administration. */
export function PlainShell() {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-dvh flex-col">
        <AppHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  );
}
