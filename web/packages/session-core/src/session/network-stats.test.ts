import { describe, expect, it } from 'vitest';
import { summarizeNetwork } from './network-stats.ts';

const report = (stats: Record<string, unknown>[]) => new Map(stats.map((s) => [s.id as string, s]));

const base = (local: Record<string, unknown>, bytes = 1_000_000, timestamp = 10_000): Record<string, unknown>[] => [
  { id: 'T', type: 'transport', selectedCandidatePairId: 'P' },
  { id: 'P', type: 'candidate-pair', localCandidateId: 'L', remoteCandidateId: 'R', currentRoundTripTime: 0.0425 },
  { id: 'L', type: 'local-candidate', ...local },
  { id: 'R', type: 'remote-candidate', candidateType: 'srflx' },
  { id: 'V', type: 'inbound-rtp', kind: 'video', bytesReceived: bytes, timestamp },
];

describe('summarizeNetwork', () => {
  it('reads a direct path, the round trip and the bitrate between two samples', () => {
    const first = summarizeNetwork(report(base({ candidateType: 'host' })), null);
    expect(first.stats).toEqual({ path: 'direct', rttMs: 43, receiveKbps: null });
    // 1 MB more in 2 s = 4000 kbit/s.
    const second = summarizeNetwork(report(base({ candidateType: 'host' }, 2_000_000, 12_000)), first.sample);
    expect(second.stats?.receiveKbps).toBe(4000);
  });

  it('tells the relay protocol apart', () => {
    const tls = summarizeNetwork(report(base({ candidateType: 'relay', relayProtocol: 'tls' })), null);
    expect(tls.stats?.path).toBe('relay-tls');
    const udp = summarizeNetwork(report(base({ candidateType: 'relay', relayProtocol: 'udp' })), null);
    expect(udp.stats?.path).toBe('relay-udp');
  });

  it('falls back to the nominated pair and returns null before any pair', () => {
    const noTransport = base({ candidateType: 'host' }).filter((s) => s.type !== 'transport');
    noTransport[0] = { ...noTransport[0], nominated: true, state: 'succeeded' };
    expect(summarizeNetwork(report(noTransport), null).stats?.path).toBe('direct');
    expect(summarizeNetwork(report([]), null).stats).toBeNull();
  });
});
