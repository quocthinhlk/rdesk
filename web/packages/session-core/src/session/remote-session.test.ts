import { create, fromBinary, type MessageInitShape, toBinary } from '@bufbuild/protobuf';
import {
  ClipboardMessageSchema,
  ClipboardOrigin,
  ControlMessageSchema,
  CursorStateSchema,
  QualityPreset,
  SessionEndReason,
  type Signal,
  SignalSchema,
  StatsReportSchema,
} from '@rdesk/proto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Emitter } from '../emitter.ts';
import type { ViewerConnectionEvents } from '../signaling/viewer-connection.ts';
import { InputEncoder } from './input.ts';
import { RemoteSession, type RemoteSessionState, type SessionSignaling } from './remote-session.ts';

class FakeSignaling extends Emitter<ViewerConnectionEvents> implements SessionSignaling {
  joined: string[] = [];
  left: string[] = [];
  sent: Signal[] = [];
  joinSession(id: string) {
    this.joined.push(id);
  }
  leaveSession(id: string) {
    this.left.push(id);
  }
  sendSignal(signal: Signal) {
    this.sent.push(signal);
    return true;
  }
  fire<K extends keyof ViewerConnectionEvents>(k: K, p: ViewerConnectionEvents[K]) {
    this.emit(k, p);
  }
}

class FakeChannel {
  binaryType = 'blob';
  readyState: RTCDataChannelState = 'open';
  bufferedAmount = 0;
  sent: Uint8Array[] = [];
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onopen: (() => void) | null = null;
  constructor(readonly label: string) {}
  send(data: Uint8Array) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 'closed';
  }
}

class FakePeer {
  connectionState: RTCPeerConnectionState = 'new';
  remoteDescription: RTCSessionDescriptionInit | null = null;
  added: RTCIceCandidateInit[] = [];
  closed = false;
  onicecandidate: ((ev: { candidate: Partial<RTCIceCandidate> | null }) => void) | null = null;
  ontrack: ((ev: unknown) => void) | null = null;
  ondatachannel: ((ev: { channel: FakeChannel }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  constructor(readonly config: RTCConfiguration) {}
  async setRemoteDescription(d: RTCSessionDescriptionInit) {
    this.remoteDescription = d;
  }
  async addIceCandidate(c: RTCIceCandidateInit) {
    this.added.push(c);
  }
  async createAnswer() {
    return { type: 'answer', sdp: 'v=0 answer' } as RTCSessionDescriptionInit;
  }
  async setLocalDescription() {}
  close() {
    this.closed = true;
  }
  // Test helpers.
  openChannel(label: string) {
    const ch = new FakeChannel(label);
    this.ondatachannel?.({ channel: ch });
    return ch;
  }
  setState(s: RTCPeerConnectionState) {
    this.connectionState = s;
    this.onconnectionstatechange?.();
  }
}

function setup() {
  const conn = new FakeSignaling();
  const peers: FakePeer[] = [];
  const session = new RemoteSession({
    connection: conn,
    sessionId: 's-1',
    iceServers: [{ urls: 'stun:example.org' }],
    createPeerConnection: (config) => {
      const p = new FakePeer(config);
      peers.push(p);
      return p as unknown as RTCPeerConnection;
    },
  });
  const states: RemoteSessionState[] = [];
  session.on('state', ({ state }) => states.push(state));
  const peer = () => {
    const p = peers.at(-1);
    if (!p) throw new Error('no peer');
    return p;
  };
  const signal = (payload: Signal['payload'], sessionId = 's-1') =>
    conn.fire('signal', create(SignalSchema, { sessionId, payload }));
  return { conn, session, peers, peer, states, signal };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('RemoteSession', () => {
  it('joins, answers the offer and trickles candidates both ways', async () => {
    const { conn, session, peer, states, signal } = setup();
    session.start();
    expect(conn.joined).toEqual(['s-1']);

    conn.fire('sessionReady', { sessionId: 's-1' });
    expect(states).toEqual(['connecting']);

    // A candidate that arrives before the offer waits for it.
    signal({
      case: 'candidate',
      value: { $typeName: 'rdesk.v1.IceCandidate', candidate: 'c1', sdpMid: '0', sdpMlineIndex: 0 },
    });
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'v=0 offer' } });
    await flush();
    const pc = peer();
    expect(pc.config.iceServers).toEqual([{ urls: 'stun:example.org' }]);
    expect(pc.remoteDescription).toEqual({ type: 'offer', sdp: 'v=0 offer' });
    expect(pc.added.map((c) => c.candidate)).toEqual(['c1']);
    expect(conn.sent.map((s) => s.payload.case)).toEqual(['answer']);

    signal({
      case: 'candidate',
      value: { $typeName: 'rdesk.v1.IceCandidate', candidate: 'c2', sdpMid: '0', sdpMlineIndex: 0 },
    });
    await flush();
    expect(pc.added.map((c) => c.candidate)).toEqual(['c1', 'c2']);

    pc.onicecandidate?.({ candidate: { candidate: 'local', sdpMid: '0', sdpMLineIndex: 0 } });
    pc.onicecandidate?.({ candidate: null });
    expect(conn.sent.map((s) => s.payload.case)).toEqual(['answer', 'candidate']);

    // Signals of another session are ignored.
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'other' } }, 's-2');
    await flush();
    expect(pc.remoteDescription?.sdp).toBe('v=0 offer');

    pc.setState('connected');
    expect(states).toEqual(['connecting', 'connected']);
  });

  it('sends input on the matching channel and drops motion when backed up', async () => {
    const { session, peer, signal } = setup();
    session.start();
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'o' } });
    await flush();
    const motion = peer().openChannel('input-motion');
    const input = peer().openChannel('input');
    const enc = new InputEncoder();
    expect(session.sendInput(enc.pointerMove({ x: 0.1, y: 0.2 }))).toBe(true);
    expect(session.sendInput(enc.key('KeyA', true, false, 0))).toBe(true);
    expect([motion.sent.length, input.sent.length]).toEqual([1, 1]);
    motion.bufferedAmount = 1 << 20;
    expect(session.sendInput(enc.pointerMove({ x: 0.1, y: 0.2 }))).toBe(false);
    expect(motion.binaryType).toBe('arraybuffer');
  });

  it('reads stats from the control channel and sends quality changes', async () => {
    const { session, peer, signal } = setup();
    session.start();
    // Chosen before the channel exists: kept, sent once it opens.
    expect(session.setQuality(QualityPreset.SMOOTH)).toBe(false);
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'o' } });
    await flush();
    const control = peer().openChannel('control');
    const stats: number[] = [];
    session.on('stats', (s) => stats.push(s.width));
    const msg = create(ControlMessageSchema, {
      payload: { case: 'statsReport', value: create(StatsReportSchema, { width: 1920, height: 1080 }) },
    });
    control.onmessage?.({ data: toBinary(ControlMessageSchema, msg).slice().buffer });
    control.onmessage?.({ data: new Uint8Array([0xff, 0xff]).buffer });
    expect(stats).toEqual([1920]);

    expect(session.setQuality(QualityPreset.SHARP)).toBe(true);
    const presets = control.sent.map((b) => fromBinary(ControlMessageSchema, b).payload);
    expect(presets.map((p) => (p.case === 'setQuality' ? p.value.preset : null))).toEqual([
      QualityPreset.SMOOTH,
      QualityPreset.SHARP,
    ]);
    const sent = fromBinary(ControlMessageSchema, control.sent[1] ?? new Uint8Array());
    expect(sent.payload).toEqual({
      case: 'setQuality',
      value: expect.objectContaining({ preset: QualityPreset.SHARP }),
    });
  });

  it('asks for an ICE restart after 5 s disconnected, at once when failed', async () => {
    const { conn, session, peer, states, signal } = setup();
    session.start();
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'o' } });
    await flush();
    const pc = peer();
    pc.setState('connected');
    pc.setState('disconnected');
    expect(states.at(-1)).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(4999);
    expect(conn.sent.some((s) => s.payload.case === 'iceRestartRequest')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(conn.sent.filter((s) => s.payload.case === 'iceRestartRequest')).toHaveLength(1);

    // It came back by itself: no restart.
    pc.setState('disconnected');
    pc.setState('connected');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(conn.sent.filter((s) => s.payload.case === 'iceRestartRequest')).toHaveLength(1);

    pc.setState('failed');
    await flush();
    expect(conn.sent.filter((s) => s.payload.case === 'iceRestartRequest')).toHaveLength(2);

    // The new offer is applied to the same peer connection.
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'restart' } });
    await flush();
    expect(pc.remoteDescription?.sdp).toBe('restart');
  });

  it('ends on SessionEnded and closes everything', async () => {
    const { conn, session, peer, signal } = setup();
    const ended: SessionEndReason[] = [];
    session.on('ended', ({ reason }) => ended.push(reason));
    session.start();
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'o' } });
    await flush();
    const ch = peer().openChannel('input');
    conn.fire('sessionEnded', { sessionId: 's-2', reason: SessionEndReason.TAKEN_OVER });
    expect(ended).toEqual([]);
    conn.fire('sessionEnded', { sessionId: 's-1', reason: SessionEndReason.TAKEN_OVER });
    expect(ended).toEqual([SessionEndReason.TAKEN_OVER]);
    expect(session.state).toBe('ended');
    expect(peer().closed).toBe(true);
    expect(ch.readyState).toBe('closed');
    expect(conn.left).toEqual(['s-1']);
    // Later signals are ignored.
    signal({ case: 'offer', value: { $typeName: 'rdesk.v1.SdpOffer', sdp: 'late' } });
    await flush();
    expect(peer().remoteDescription?.sdp).toBe('o');
  });

  it('close() leaves without an ended event', () => {
    const { conn, session } = setup();
    const ended: unknown[] = [];
    session.on('ended', (e) => ended.push(e));
    session.start();
    session.close();
    expect(conn.left).toEqual(['s-1']);
    expect(ended).toEqual([]);
    expect(session.state).toBe('ended');
  });

  describe('clipboard', () => {
    const connected = async () => {
      const t = setup();
      t.session.start();
      t.signal({ case: 'offer', value: { sdp: 'v=0 offer' } } as Signal['payload']);
      await flush();
      const ch = t.peer().openChannel('clipboard');
      return { ...t, ch };
    };
    const sentMessages = (ch: { sent: Uint8Array[] }) => ch.sent.map((b) => fromBinary(ClipboardMessageSchema, b));
    const fromAgent = (init: MessageInitShape<typeof ClipboardMessageSchema>) =>
      toBinary(ClipboardMessageSchema, create(ClipboardMessageSchema, init)).slice().buffer;

    it('sends text and resolves once the Mac acknowledges it', async () => {
      const { session, ch } = await connected();
      const done = session.sendClipboardText('xin chào');
      const [msg] = sentMessages(ch);
      expect(msg?.payload.case).toBe('update');
      const update = msg?.payload.case === 'update' ? msg.payload.value : undefined;
      expect(update?.seq).toBe(1n);
      expect(update?.origin).toBe(ClipboardOrigin.VIEWER);
      expect(new TextDecoder().decode(update?.items[0]?.data)).toBe('xin chào');

      ch.onmessage?.({ data: fromAgent({ payload: { case: 'ack', value: { seq: 1n } } }) });
      await expect(done).resolves.toBe(true);
      // The Mac has it already: nothing goes out again.
      await expect(session.sendClipboardText('xin chào')).resolves.toBe(true);
      expect(ch.sent).toHaveLength(1);
    });

    it('gives up without an ack, and refuses empty or oversized text', async () => {
      const { session, ch } = await connected();
      const done = session.sendClipboardText('lost', 500);
      await vi.advanceTimersByTimeAsync(500);
      await expect(done).resolves.toBe(false);
      await expect(session.sendClipboardText('')).resolves.toBe(false);
      await expect(session.sendClipboardText('x'.repeat(60 * 1024 + 1))).resolves.toBe(false);
      expect(ch.sent).toHaveLength(1);
    });

    it('passes text from the Mac on, acknowledges it and does not send it back', async () => {
      const { session, ch } = await connected();
      const got: string[] = [];
      session.on('clipboard', ({ text }) => got.push(text));
      const update = {
        seq: 4n,
        origin: ClipboardOrigin.AGENT,
        items: [{ mime: 'text/plain', data: new TextEncoder().encode('from Mac') }],
      };
      ch.onmessage?.({ data: fromAgent({ payload: { case: 'update', value: update } }) });
      expect(got).toEqual(['from Mac']);
      const ack = sentMessages(ch)[0];
      expect(ack?.payload.case === 'ack' && ack.payload.value.seq).toBe(4n);
      await expect(session.sendClipboardText('from Mac')).resolves.toBe(true);
      expect(ch.sent).toHaveLength(1);
    });
  });

  it('passes the pointer look on', async () => {
    const { session, signal, peer } = setup();
    session.start();
    signal({ case: 'offer', value: { sdp: 'v=0 offer' } } as Signal['payload']);
    await flush();
    const ch = peer().openChannel('cursor');
    const shapes: number[] = [];
    session.on('cursor', (c) => shapes.push(c.shapeId));
    const state = create(CursorStateSchema, {
      shapeId: 3,
      imagePng: new Uint8Array([1]),
      width: 28,
      height: 40,
      visible: true,
    });
    ch.onmessage?.({ data: toBinary(CursorStateSchema, state).slice().buffer });
    ch.onmessage?.({ data: new Uint8Array([0xff, 0xff]).buffer });
    expect(shapes).toEqual([3]);
  });
});
