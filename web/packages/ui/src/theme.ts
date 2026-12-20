// Theme switching for RDesk apps. Dark is the default and is set statically on <html> so that no
// inline script is needed (CSP script-src 'self'). Only the theme preference is stored, never
// anything related to authentication.
import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const storageKey = 'rdesk.theme';
const changeEvent = 'rdesk:theme';

export function storedTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyTheme(theme: Theme, persist = false) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.dispatchEvent(new Event(changeEvent));
  if (!persist) return;
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Storage can be disabled by policy; the theme still applies for this page.
  }
}

function subscribe(onChange: () => void) {
  document.addEventListener(changeEvent, onChange);
  return () => document.removeEventListener(changeEvent, onChange);
}

/** The theme on <html>, re-rendering when applyTheme changes it. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => 'dark');
}
