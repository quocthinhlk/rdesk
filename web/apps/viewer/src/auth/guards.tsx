import type { Me } from '@rdesk/api-client';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { FullPageError } from '../components/full-page-error.tsx';
import { FullPageSpinner } from '../components/full-page-spinner.tsx';
import { useMe } from './me.ts';
import { type Notice, peekNotice } from './notice.ts';

export type FromState = { from?: string | undefined; notice?: Notice | undefined };

/**
 * Where a signed-in account belongs: a pending password change comes first, then the platform
 * administrator goes to account management and everyone else to their devices (ADR-0015).
 */
export function landing(me: Me): string {
  if (me.user.must_change_password) return '/change-password';
  return me.user.is_platform_admin ? '/admin' : '/devices';
}

/** Who may see a page: any signed-in account, a regular user (devices, tokens) or the admin. */
export type Audience = 'any' | 'user' | 'admin';

function allowed(me: Me, audience: Audience): boolean {
  switch (audience) {
    case 'any':
      return true;
    case 'user':
      return !me.user.must_change_password && !me.user.is_platform_admin;
    case 'admin':
      return !me.user.must_change_password && me.user.is_platform_admin;
  }
}

/**
 * Renders children only for a signed-in account of the audience. Others who are signed out go to
 * /login and come back afterwards; signed-in accounts of another audience go to their landing page.
 */
export function RequireAuth({ children, audience = 'user' }: { children: ReactNode; audience?: Audience }) {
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
  if (!allowed(me.data, audience)) return <Navigate to={landing(me.data)} replace />;
  return children;
}

/** The login pages; a signed-in account goes straight to where it belongs. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <FullPageSpinner />;
  if (me.data) {
    const from = (location.state as FromState | null)?.from;
    const target = landing(me.data);
    // `from` only counts for a regular user without a pending password change.
    return <Navigate to={from && target === '/devices' ? from : target} replace />;
  }
  return children;
}
