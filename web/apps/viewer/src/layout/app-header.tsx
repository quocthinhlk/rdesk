import {
  applyTheme,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  type Theme,
  useTheme,
} from '@rdesk/ui';
import { ArrowLeft, KeyRound, LogOut, Monitor, MonitorSmartphone, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useMatch, useNavigate } from 'react-router';
import { signedOut, useMe } from '../auth/me.ts';
import { setNotice } from '../auth/notice.ts';
import { viewerConnection } from '../devices/realtime.ts';
import { useDevices } from '../devices/store.ts';
import { api } from '../lib/api.ts';
import { t } from '../strings/index.ts';

export function AppHeader() {
  const me = useMe();
  const navigate = useNavigate();
  const sessionRoute = useMatch('/devices/:id/session/:sid');
  const deviceId = sessionRoute?.params.id;
  const deviceName = useDevices((s) => (deviceId ? s.devices[deviceId]?.name : undefined));
  const theme = useTheme();
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    try {
      await api.POST('/v1/auth/logout');
    } catch {
      // Already signed out, or the server is unreachable: either way forget the session here.
    }
    viewerConnection.close();
    setNotice('signedOut');
    signedOut();
    navigate('/login', { replace: true });
  }

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
  }

  const username = me.data?.user.username ?? '';
  const mustChange = me.data?.user.must_change_password ?? true;
  const isAdmin = me.data?.user.is_platform_admin ?? false;
  const home = isAdmin ? '/admin' : '/devices';
  const nav = mustChange
    ? []
    : isAdmin
      ? [{ to: '/admin', label: t.nav.users }]
      : [
          { to: '/devices', label: t.nav.devices },
          { to: '/tokens', label: t.nav.tokens },
        ];
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className={`mx-auto flex h-14 items-center gap-3 px-4 ${sessionRoute ? '' : 'max-w-5xl'}`}>
        {sessionRoute ? (
          <>
            <Button variant="ghost" size="icon" asChild>
              <Link to="/devices" aria-label={t.header.backToDevices}>
                <ArrowLeft aria-hidden />
              </Link>
            </Button>
            <Monitor className="size-4 text-muted-foreground" aria-hidden />
            <span className="truncate font-semibold">{deviceName ?? t.session.title}</span>
          </>
        ) : (
          <Link
            to={home}
            className="flex items-center gap-2 rounded-md font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <MonitorSmartphone className="size-4" aria-hidden />
            </span>
            {t.appName}
          </Link>
        )}
        {!sessionRoute && nav.length > 0 && (
          <nav className="flex items-center gap-1" aria-label={t.header.accountMenu}>
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-accent ${isActive ? 'bg-accent font-medium' : 'text-muted-foreground'}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2" aria-label={t.header.accountMenu}>
                <span
                  className="flex size-7 items-center justify-center rounded-full bg-secondary text-xs font-semibold uppercase"
                  aria-hidden
                >
                  {username.charAt(0) || '?'}
                </span>
                <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline">{username}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="flex flex-col gap-0.5">
                <span className="text-xs font-normal text-muted-foreground">{t.header.signedInAs}</span>
                <span className="truncate" data-testid="account-username">
                  {username}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate('/change-password')}>
                <KeyRound aria-hidden />
                {t.header.changePassword}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={toggleTheme}>
                {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
                {theme === 'dark' ? t.header.themeLight : t.header.themeDark}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void logout()} disabled={leaving}>
                <LogOut aria-hidden />
                {t.header.logout}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
