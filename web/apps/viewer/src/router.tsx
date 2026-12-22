import { lazy, type ReactNode, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { RedirectIfSignedIn, RequireAuth } from './auth/guards.tsx';
import { FullPageSpinner } from './components/full-page-spinner.tsx';
import { CoursePage } from './landing/course-page.tsx';
import { CoursesPage } from './landing/courses-page.tsx';
import { HomePage } from './landing/home-page.tsx';
import { LessonPage } from './landing/lesson-page.tsx';
import { ForgotPasswordPage } from './routes/forgot-password.tsx';
import { LoginPage } from './routes/login.tsx';
import { NotFoundPage } from './routes/not-found.tsx';
import { TotpPage } from './routes/totp.tsx';
import { TotpSetupPage } from './routes/totp-setup.tsx';

const signedIn = () => import('./signed-in.ts');
const AppShell = lazy(() => signedIn().then((m) => ({ default: m.AppShell })));
const PlainShell = lazy(() => signedIn().then((m) => ({ default: m.PlainShell })));
const DevicesPage = lazy(() => signedIn().then((m) => ({ default: m.DevicesPage })));
const SessionPage = lazy(() => signedIn().then((m) => ({ default: m.SessionPage })));
const TokensPage = lazy(() => signedIn().then((m) => ({ default: m.TokensPage })));
const AdminPage = lazy(() => signedIn().then((m) => ({ default: m.AdminPage })));
const ChangePasswordPage = lazy(() => signedIn().then((m) => ({ default: m.ChangePasswordPage })));

const page = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>;
const publicPage = (node: ReactNode) => <RedirectIfSignedIn>{node}</RedirectIfSignedIn>;

export const router = createBrowserRouter([
  // Home: a welcome for visitors; a signed-in account goes where it belongs.
  { path: '/', element: publicPage(<HomePage />) },
  // The course pages are open to everyone, signed in or not.
  { path: '/courses', element: <CoursesPage /> },
  { path: '/courses/:slug', element: <CoursePage /> },
  { path: '/courses/:slug/lessons/:lessonId', element: <LessonPage /> },
  { path: '/login', element: publicPage(<LoginPage />) },
  { path: '/login/totp', element: publicPage(<TotpPage />) },
  { path: '/login/totp-setup', element: publicPage(<TotpSetupPage />) },
  { path: '/forgot-password', element: publicPage(<ForgotPasswordPage />) },
  {
    // Regular users: devices, remote sessions and access tokens. The shell owns the viewer WebSocket.
    element: <RequireAuth audience="user">{page(<AppShell />)}</RequireAuth>,
    children: [
      { path: '/devices', element: page(<DevicesPage />) },
      { path: '/devices/:id/session/:sid', element: page(<SessionPage />) },
      { path: '/tokens', element: page(<TokensPage />) },
    ],
  },
  {
    element: <RequireAuth audience="any">{page(<PlainShell />)}</RequireAuth>,
    children: [{ path: '/change-password', element: page(<ChangePasswordPage />) }],
  },
  {
    element: <RequireAuth audience="admin">{page(<PlainShell />)}</RequireAuth>,
    children: [{ path: '/admin', element: page(<AdminPage />) }],
  },
  { path: '*', element: <NotFoundPage /> },
]);
