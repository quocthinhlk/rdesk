// What the toolbar shows about the connection: the path the media takes, the round trip and the
// video bitrate, from the browser's own WebRTC statistics.

export type NetworkPath = 'direct' | 'relay-udp' | 'relay-tcp' | 'relay-tls';

export type NetworkStats = {
  path: NetworkPath;
  /** Round trip of the selected candidate pair; null until measured. */
  rttMs: number | null;
  /** Video received since the previous sample; null on the first one. */
  receiveKbps: number | null;
};

/** The video byte count and its time, kept between two samples. */
export type BytesSample = { bytes: number; timestampMs: number };

type Stat = Record<string, unknown>;

const str = (s: Stat | undefined, key: string): string | undefined =>
  typeof s?.[key] === 'string' ? (s[key] as string) : undefined;
const num = (s: Stat | undefined, key: string): number | undefined =>
  typeof s?.[key] === 'number' ? (s[key] as number) : undefined;

/** Reads an RTCStatsReport (or any map of id → stat). */
export function summarizeNetwork(
  report: { forEach(cb: (value: Stat, key: string) => void): void },
  previous: BytesSample | null,
): { stats: NetworkStats | null; sample: BytesSample | null } {
  const byId = new Map<string, Stat>();
  report.forEach((value, key) => {
    byId.set(key, value);
  });
  const all = [...byId.values()];

  const transport = all.find((s) => s.type === 'transport' && str(s, 'selectedCandidatePairId'));
  const pairId = str(transport, 'selectedCandidatePairId');
  const pair =
    (pairId ? byId.get(pairId) : undefined) ??
    all.find((s) => s.type === 'candidate-pair' && s.nominated === true && s.state === 'succeeded');

  let sample: BytesSample | null = null;
  let receiveKbps: number | null = null;
  const video = all.find((s) => s.type === 'inbound-rtp' && s.kind === 'video');
  const bytes = num(video, 'bytesReceived');
  const at = num(video, 'timestamp');
  if (bytes !== undefined && at !== undefined) {
    sample = { bytes, timestampMs: at };
    if (previous && at > previous.timestampMs && bytes >= previous.bytes) {
      receiveKbps = Math.round(((bytes - previous.bytes) * 8) / (at - previous.timestampMs));
    }
  }
  if (!pair) return { stats: null, sample };

  const local = byId.get(str(pair, 'localCandidateId') ?? '');
  const remote = byId.get(str(pair, 'remoteCandidateId') ?? '');
  let path: NetworkPath = 'direct';
  if (str(local, 'candidateType') === 'relay' || str(remote, 'candidateType') === 'relay') {
    const protocol = str(local, 'relayProtocol');
    path = protocol === 'tcp' ? 'relay-tcp' : protocol === 'tls' ? 'relay-tls' : 'relay-udp';
  }
  const rtt = num(pair, 'currentRoundTripTime');
  return {
    stats: { path, rttMs: rtt === undefined ? null : Math.round(rtt * 1000), receiveKbps },
    sample,
  };
}
