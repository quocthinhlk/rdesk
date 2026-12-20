import { lazy, type ReactNode, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { RedirectIfSignedIn, RequireAuth } from './auth/guards.tsx';
import { FullPageSpinner } from './components/full-page-spinner.tsx';
import { LoginPage } from './routes/login.tsx';
import { NotFoundPage } from './routes/not-found.tsx';
import { TotpPage } from './routes/totp.tsx';

const signedIn = () => import('./signed-in.ts');
const AppShell = lazy(() => signedIn().then((m) => ({ default: m.AppShell })));
const DevicesPage = lazy(() => signedIn().then((m) => ({ default: m.DevicesPage })));
const SessionPage = lazy(() => signedIn().then((m) => ({ default: m.SessionPage })));

const page = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>;

export const router = createBrowserRouter([
  { path: '/login', element: <RedirectIfSignedIn>{<LoginPage />}</RedirectIfSignedIn> },
  { path: '/login/totp', element: <RedirectIfSignedIn>{<TotpPage />}</RedirectIfSignedIn> },
  {
    path: '/',
    element: <RequireAuth>{page(<AppShell />)}</RequireAuth>,
    children: [
      { index: true, element: page(<DevicesPage />) },
      { path: 'devices/:id/session/:sid', element: page(<SessionPage />) },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
