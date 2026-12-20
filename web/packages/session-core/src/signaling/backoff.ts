export type BackoffOptions = {
  /** First delay, in milliseconds. */
  minMs: number;
  /** Largest delay, in milliseconds. */
  maxMs: number;
  /** Relative jitter: 0.2 spreads each delay over ±20 %. */
  jitter: number;
};

/**
 * Delay before reconnect attempt `attempt` (0 for the first): minMs · 2^attempt, capped at maxMs,
 * then spread by ±jitter so that many clients do not reconnect in step. `random` returns [0, 1).
 */
export function backoffDelay(attempt: number, o: BackoffOptions, random: () => number): number {
  const base = Math.min(o.maxMs, o.minMs * 2 ** Math.max(0, attempt));
  const spread = 1 + o.jitter * (2 * random() - 1);
  return Math.round(base * spread);
}
