import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { FullPageError } from '../components/full-page-error.tsx';
import { FullPageSpinner } from '../components/full-page-spinner.tsx';
import { useMe } from './me.ts';
import { type Notice, peekNotice } from './notice.ts';

export type FromState = { from?: string | undefined; notice?: Notice | undefined };

/** Renders children only for a signed-in user; others go to /login and come back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <FullPageSpinner />;
  if (me.isError) return <FullPageError onRetry={() => me.refetch()} />;
  if (!me.data) {
    const from = location.pathname + location.search;
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: from === '/' ? undefined : from, notice: peekNotice() } satisfies FromState}
      />
    );
  }
  return children;
}

/** The login pages; a signed-in user goes straight to the app. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <FullPageSpinner />;
  if (me.data) return <Navigate to={(location.state as FromState | null)?.from ?? '/'} replace />;
  return children;
}
