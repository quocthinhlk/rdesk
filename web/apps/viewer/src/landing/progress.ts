// Which lessons a visitor has finished, kept in this browser only.
import { useCallback, useSyncExternalStore } from 'react';

const key = 'selflearning.progress';
type Progress = Record<string, string[]>;

const listeners = new Set<() => void>();
let cache: Progress | null = null;

function read(): Progress {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    cache = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Progress) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(next: Progress) {
  cache = next;
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Private mode or full storage: progress lasts for this visit.
  }
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) {
      cache = null;
      fn();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

const empty: string[] = [];

/** The finished lesson ids of one course, and a setter. */
export function useCourseProgress(slug: string) {
  const done = useSyncExternalStore(subscribe, () => {
    const list = read()[slug];
    return Array.isArray(list) ? list : empty;
  });
  const setDone = useCallback(
    (id: string, finished: boolean) => {
      const current = read();
      const list = new Set(Array.isArray(current[slug]) ? current[slug] : []);
      if (finished) list.add(id);
      else list.delete(id);
      write({ ...current, [slug]: [...list] });
    },
    [slug],
  );
  return { done, setDone };
}
