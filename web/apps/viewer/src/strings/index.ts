import { type Strings, vi } from './vi.ts';

export type { Strings };

/** The active locale. Only Vietnamese exists today; add `en.ts` (type Strings) and pick it here. */
export const locale = 'vi';
export const t: Strings = vi;
