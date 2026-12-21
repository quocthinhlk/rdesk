import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  DevicePresenceSchema,
  DevicePresenceState,
  ErrorInfoSchema,
  PongSchema,
  SessionEndedSchema,
  SessionEndReason,
  SignalSchema,
  type ViewerFrame,
  ViewerFrameSchema,
  type ViewerServerFrame,
  ViewerServerFrameSchema,
} from '@rdesk/proto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backoffDelay } from './backoff.ts';
import { CloseCode, ViewerConnection, type ViewerConnectionEvents, type WebSocketLike } from './viewer-connection.ts';

class FakeSocket implements WebSocketLike {
  binaryType: BinaryType = 'blob';
  readyState = 0;
  onopen: ((ev: Event) => unknown) | null = null;
  onmessage: ((ev: MessageEvent) => unknown) | null = null;
  onclose: ((ev: CloseEvent) => unknown) | null = null;
  onerror: ((ev: Event) => unknown) | null = null;
  sent: ViewerFrame[] = [];
  closedWith: number | undefined;

  constructor(readonly url: string) {}

  send(data: Uint8Array): void {
    this.sent.push(fromBinary(ViewerFrameSchema, data));
  }
  close(code?: number): void {
    this.closedWith = code;
    this.readyState = 3;
  }
  // Server side of the fake.
  serverOpen(): void {
    this.readyState = 1;
    this.onopen?.(new Event('open'));
  }
  serverSend(payload: ViewerServerFrame['payload'], correlationId = 0n): void {
    const frame = create(ViewerServerFrameSchema, { version: 1, msgId: 1n, correlationId, tsUnixMs: 0n, payload });
    const bytes = toBinary(ViewerServerFrameSchema, frame);
    this.onmessage?.(new MessageEvent('message', { data: bytes.slice().buffer }));
  }
  serverClose(code: number): void {
    this.readyState = 3;
    this.onclose?.({ code } as CloseEvent);
  }
  cases(): (string | undefined)[] {
    return this.sent.map((f) => f.payload.case);
  }
}

function setup(opts: { random?: number } = {}) {
  const sockets: FakeSocket[] = [];
  const conn = new ViewerConnection({
    url: 'ws://test/v1/viewer/ws',
    createWebSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    random: () => opts.random ?? 0.5,
  });
  const events: Partial<Record<keyof ViewerConnectionEvents, unknown[]>> = {};
  const record = <K extends keyof ViewerConnectionEvents>(k: K) =>
    conn.on(k, (p) => {
      events[k] = [...(events[k] ?? []), p];
    });
  for (const k of ['state', 'open', 'devicePresence', 'sessionEnded', 'error', 'pong', 'stopped'] as const) record(k);
  const last = () => {
    const s = sockets.at(-1);
    if (!s) throw new Error('no socket');
    return s;
  };
  return { conn, sockets, events, last };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T00:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('backoffDelay', () => {
  const o = { minMs: 500, maxMs: 8000, jitter: 0.2 };
  it('doubles from 0.5 s and stops at 8 s', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map((a) => backoffDelay(a, o, () => 0.5))).toEqual([
      500, 1000, 2000, 4000, 8000, 8000, 8000,
    ]);
  });
  it('spreads each delay by ±20 %', () => {
    expect(backoffDelay(0, o, () => 0)).toBe(400);
    expect(backoffDelay(4, o, () => 0.999999)).toBe(9600);
  });
});

describe('ViewerConnection', () => {
  it('sends binary frames with an envelope and subscribes after opening', () => {
    const { conn, last, events } = setup();
    conn.subscribeDevices();
    conn.connect();
    const ws = last();
    expect(ws.binaryType).toBe('arraybuffer');
    expect(ws.sent).toHaveLength(0);
    ws.serverOpen();
    expect(ws.cases()).toEqual(['subscribeDevices']);
    const f = ws.sent[0];
    expect(f?.version).toBe(1);
    expect(f?.msgId).toBe(1n);
    expect(f?.tsUnixMs).toBe(BigInt(Date.parse('2026-12-19T00:00:00Z')));
    expect(conn.state).toBe('open');
    expect(events.state).toEqual([
      { state: 'connecting', attempt: 0 },
      { state: 'open', attempt: 0 },
    ]);
    expect(events.open).toEqual([{ reconnect: false }]);
  });

  it('subscribes at once when already open', () => {
    const { conn, last } = setup();
    conn.connect();
    last().serverOpen();
    conn.subscribeDevices();
    expect(last().cases()).toEqual(['subscribeDevices']);
  });

  it('turns DevicePresence into a typed event', () => {
    const { conn, last, events } = setup();
    conn.connect();
    last().serverOpen();
    last().serverSend({
      case: 'devicePresence',
      value: create(DevicePresenceSchema, {
        deviceId: 'd1',
        state: DevicePresenceState.SLEEP,
        sinceMs: 1_000n,
        lastSeenMs: 2_000n,
        activeSessionId: '',
      }),
    });
    last().serverSend({
      case: 'devicePresence',
      value: create(DevicePresenceSchema, {
        deviceId: 'd1',
        state: 99 as DevicePresenceState,
        sinceMs: 3_000n,
        activeSessionId: 's1',
      }),
    });
    expect(events.devicePresence).toEqual([
      { deviceId: 'd1', state: 'sleep', since: new Date(1000), lastSeen: new Date(2000), activeSessionId: null },
      { deviceId: 'd1', state: 'unknown', since: new Date(3000), lastSeen: null, activeSessionId: 's1' },
    ]);
  });

  it('emits sessionEnded and errors with their correlation id', () => {
    const { conn, last, events } = setup();
    conn.connect();
    last().serverOpen();
    last().serverSend({
      case: 'sessionEnded',
      value: create(SessionEndedSchema, { sessionId: 's', reason: SessionEndReason.TAKEN_OVER }),
    });
    last().serverSend(
      { case: 'error', value: create(ErrorInfoSchema, { code: 'session_not_joinable', message: 'x' }) },
      5n,
    );
    expect(events.sessionEnded).toEqual([{ sessionId: 's', reason: SessionEndReason.TAKEN_OVER }]);
    expect(events.error?.[0]).toMatchObject({ code: 'session_not_joinable', correlationId: 5n });
  });

  it('ignores frames it cannot decode', () => {
    const { conn, last, events } = setup();
    conn.connect();
    last().serverOpen();
    last().onmessage?.(new MessageEvent('message', { data: new Uint8Array([0xff, 0xff, 0xff]).buffer }));
    last().onmessage?.(new MessageEvent('message', { data: 'text' }));
    expect(events.devicePresence).toBeUndefined();
    expect(conn.state).toBe('open');
  });

  it('pings every 20 s and reports the round trip', () => {
    const { conn, last, events } = setup();
    conn.connect();
    last().serverOpen();
    vi.advanceTimersByTime(19_999);
    expect(last().cases()).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(last().cases()).toEqual(['ping']);
    const ping = last().sent[0];
    if (ping?.payload.case !== 'ping') throw new Error('expected ping');
    vi.advanceTimersByTime(40);
    last().serverSend({ case: 'pong', value: create(PongSchema, { tsMs: ping.payload.value.tsMs }) }, ping.msgId);
    expect(events.pong).toEqual([{ rttMs: 40 }]);
    vi.advanceTimersByTime(20_000);
    expect(last().cases()).toEqual(['ping', 'ping']);
  });

  it('reconnects with growing delays and subscribes again', () => {
    const { conn, sockets, last, events } = setup();
    conn.subscribeDevices();
    conn.connect();
    last().serverOpen();
    last().serverClose(1006);
    expect(conn.state).toBe('reconnecting');
    expect(sockets).toHaveLength(1);

    vi.advanceTimersByTime(499);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
    last().serverClose(1006); // failed before opening
    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(3);

    last().serverOpen();
    expect(conn.state).toBe('open');
    expect(last().cases()).toEqual(['subscribeDevices']);
    expect(last().sent[0]?.msgId).toBe(1n); // msg_id restarts on each connection
    expect(events.open).toEqual([{ reconnect: false }, { reconnect: true }]);

    // A successful open resets the delay.
    last().serverClose(1001);
    vi.advanceTimersByTime(500);
    expect(sockets).toHaveLength(4);
  });

  it('caps the delay at 8 s', () => {
    const { conn, sockets, last } = setup();
    conn.connect();
    for (let i = 0; i < 8; i++) {
      last().serverClose(1006);
      vi.advanceTimersByTime(8000);
    }
    expect(sockets).toHaveLength(9);
  });

  it('waits at least 30 s after 4429 and the longest delay after 4400', () => {
    const { conn, sockets, last } = setup();
    conn.connect();
    last().serverOpen();
    last().serverClose(CloseCode.rateLimited);
    vi.advanceTimersByTime(29_999);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
    last().serverOpen();
    last().serverClose(CloseCode.badRequest);
    vi.advanceTimersByTime(7_999);
    expect(sockets).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(3);
  });

  it.each([
    [CloseCode.unauthenticated, 'unauthenticated'],
    [CloseCode.forbidden, 'forbidden'],
    [CloseCode.replaced, 'replaced'],
  ] as const)('stops for good on %i', (code, reason) => {
    const { conn, sockets, last, events } = setup();
    conn.connect();
    last().serverOpen();
    last().serverClose(code);
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
    expect(conn.state).toBe('closed');
    expect(events.stopped).toEqual([{ reason, code }]);
  });

  it('drops a silent socket and reconnects', () => {
    const { conn, sockets, last } = setup();
    conn.connect();
    const first = last();
    first.serverOpen();
    // Pings go out but nothing comes back for 50 s (2.5 ping periods).
    vi.advanceTimersByTime(60_000);
    expect(first.closedWith).toBe(CloseCode.normal);
    expect(conn.state).not.toBe('open');
    vi.advanceTimersByTime(500);
    expect(sockets.length).toBeGreaterThan(1);
  });

  it('close() stops reconnecting and closes with 1000', () => {
    const { conn, sockets, last, events } = setup();
    conn.connect();
    last().serverOpen();
    const ws = last();
    conn.close();
    expect(ws.closedWith).toBe(1000);
    expect(ws.onclose).toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
    expect(events.stopped).toEqual([{ reason: 'closed', code: 1000 }]);

    // A pending retry is cancelled too.
    conn.connect();
    last().serverClose(1006);
    conn.close();
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(2);
  });

  it('does not send while closed', () => {
    const { conn, sockets } = setup();
    conn.subscribeDevices();
    expect(sockets).toHaveLength(0);
  });

  it('joins a session, joins again after a reconnect, and relays signals', () => {
    const { conn, last } = setup();
    conn.connect();
    last().serverOpen();
    conn.joinSession('s-1');
    const first = last();
    expect(first.sent.at(-1)?.payload).toEqual({
      case: 'sessionJoin',
      value: expect.objectContaining({ sessionId: 's-1' }),
    });
    expect(conn.sendSignal(create(SignalSchema, { sessionId: 's-1' }))).toBe(true);
    expect(first.cases().at(-1)).toBe('signal');

    first.serverClose(1006);
    expect(conn.sendSignal(create(SignalSchema, { sessionId: 's-1' }))).toBe(false);
    vi.advanceTimersByTime(1000);
    last().serverOpen();
    expect(last().cases()).toEqual(['sessionJoin']);

    conn.leaveSession('s-1');
    last().serverClose(1006);
    vi.advanceTimersByTime(2000);
    last().serverOpen();
    expect(last().cases()).toEqual([]);
  });
});
