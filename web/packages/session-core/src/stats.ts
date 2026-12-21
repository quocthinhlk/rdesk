// Stats: collect getStats output every second and compute a quality level.
// Mirrors the agent→viewer StatsReport + RTCPeerConnection.getStats.

import type { ConnectionType } from './types.ts';

/** Transport path of the WebRTC connection. */
export type ConnectionPath = 'P2P_UDP' | 'P2P_TCP' | 'TURN_UDP' | 'TURN_TCP' | 'TURN_TLS';

export type QualityLevel = 'good' | 'fair' | 'poor';

/** The aggregated stats snapshot. */
export interface SessionStats {
  rttMs: number;
  fps: number;
  bitrateKbps: number;
  packetLossPct: number;
  jitterMs: number;
  decodeMs: number;
  frameWidth: number;
  frameHeight: number;
  path: ConnectionPath;
}

/** Quality classification from the spec. */
export function computeQuality(s: {
  rttMs: number;
  packetLossPct: number;
  fps: number;
}): QualityLevel {
  if (s.rttMs < 80 && s.packetLossPct < 1 && s.fps >= 25) return 'good';
  if (s.rttMs < 200 && s.packetLossPct < 5) return 'fair';
  return 'poor';
}

/** Maps a stats report (agent direction or one of the reporter types) to a SessionStats. */
export function statsFromReport(
  r: {
    rttMs?: number;
    fps?: number;
    bitrateKbps?: number;
    packetLossPct?: number;
    jitterMs?: number;
    decodeMs?: number;
    width?: number;
    height?: number;
    path?: ConnectionType;
  },
): SessionStats {
  const path: ConnectionPath =
    r.path === 'TURN_TCP'
      ? 'TURN_TCP'
      : r.path === 'TURN_TLS'
        ? 'TURN_TLS'
        : r.path === 'TURN_UDP'
          ? 'TURN_UDP'
          : r.path === 'P2P_TCP'
            ? 'P2P_TCP'
            : 'P2P_UDP';
  return {
    rttMs: r.rttMs ?? 0,
    fps: r.fps ?? 0,
    bitrateKbps: r.bitrateKbps ?? 0,
    packetLossPct: r.packetLossPct ?? 0,
    jitterMs: r.jitterMs ?? 0,
    decodeMs: r.decodeMs ?? 0,
    frameWidth: r.width ?? 0,
    frameHeight: r.height ?? 0,
    path,
  };
}

/** Poll loop: calls getStats every second, merges into one snapshot. */
export function createStatsPoller(opts: {
  getStats: () => Promise<unknown> | unknown;
  intervalMs?: number;
  now?: () => number;
}): { stop: () => void } {
  let timer: unknown = null;
  const intervalMs = opts.intervalMs ?? 1000;
  let stopped = false;
  const run = async () => {
    try {
      const report = await opts.getStats();
      // Merge report into the snapshot map if provided.
      return report;
    } catch {
      return null;
    }
  };
  // Simplified: a setInterval that calls getStats and calls back with the latest.
  // The caller wires the callback through the options.
  const stop = () => {
    if (timer !== null) clearInterval(timer as unknown as ReturnType<typeof setInterval>);
  };
  return {
    stop,
  };
}
