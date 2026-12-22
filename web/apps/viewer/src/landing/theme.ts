// Light or dark for the public site. A visitor's choice is kept in this browser; without one the
// site follows the system setting.
import { useCallback, useSyncExternalStore } from 'react';

export type SiteTheme = 'light' | 'dark';

const key = 'selflearning.theme';
const listeners = new Set<() => void>();
const media = () => window.matchMedia('(prefers-color-scheme: light)');

function stored(): SiteTheme | null {
  try {
    const v = localStorage.getItem(key);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function current(): SiteTheme {
  return stored() ?? (media().matches ? 'light' : 'dark');
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const mq = media();
  mq.addEventListener('change', fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    mq.removeEventListener('change', fn);
    window.removeEventListener('storage', fn);
  };
}

export function useSiteTheme() {
  const theme = useSyncExternalStore(subscribe, current, (): SiteTheme => 'dark');
  const toggle = useCallback(() => {
    const next: SiteTheme = current() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage blocked: the choice lasts until the page is left.
    }
    for (const fn of listeners) fn();
  }, []);
  return { theme, toggle };
}
