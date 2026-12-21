// The browser's WebSocket to the gateway (WSS /v1/viewer/ws, docs/PROTOCOL.md). Framework-free
// (ADR-0008): the UI subscribes to typed events.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  DevicePresenceState,
  type ErrorInfo,
  PingSchema,
  SessionEndReason,
  SessionJoinSchema,
  type Signal,
  SubscribeDevicesSchema,
  type ViewerFrame,
  ViewerFrameSchema,
  type ViewerServerFrame,
  ViewerServerFrameSchema,
} from '@rdesk/proto';
import { Emitter } from '../emitter.ts';
import { type BackoffOptions, backoffDelay } from './backoff.ts';

export const protocolVersion = 1;

/** WebSocket close codes of docs/PROTOCOL.md §1.3. */
export const CloseCode = {
  normal: 1000,
  goingAway: 1001,
  tooBig: 1009,
  badRequest: 4400,
  unauthenticated: 4401,
  forbidden: 4403,
  replaced: 4409,
  rateLimited: 4429,
} as const;

export type PresenceState = 'unknown' | 'online' | 'sleep' | 'offline';

export function presenceStateOf(s: DevicePresenceState): PresenceState {
  switch (s) {
    case DevicePresenceState.ONLINE:
      return 'online';
    case DevicePresenceState.SLEEP:
      return 'sleep';
    case DevicePresenceState.OFFLINE:
      return 'offline';
    default:
      return 'unknown';
  }
}

/** DevicePresence in plain JavaScript types. */
export type DevicePresenceEvent = {
  deviceId: string;
  state: PresenceState;
  /** When the device entered `state`. */
  since: Date;
  /** Last frame from the agent; null if never seen. */
  lastSeen: Date | null;
  /** The session holding the device, or null. */
  activeSessionId: string | null;
};

export type ConnectionState =
  /** First attempt, or the user asked to connect again. */
  | 'connecting'
  | 'open'
  /** The socket dropped; another attempt is scheduled or running. */
  | 'reconnecting'
  /** Stopped for good: close() was called, or the server said not to come back. */
  | 'closed';

/** Why the connection stopped for good. */
export type StopReason = 'closed' | 'unauthenticated' | 'forbidden' | 'replaced';

export type ViewerConnectionEvents = {
  state: { state: ConnectionState; attempt: number };
  /** The socket opened (also after a reconnect): callers refetch what they may have missed. */
  open: { reconnect: boolean };
  devicePresence: DevicePresenceEvent;
  sessionReady: { sessionId: string };
  sessionEnded: { sessionId: string; reason: SessionEndReason };
  signal: Signal;
  error: ErrorInfo & { correlationId: bigint };
  pong: { rttMs: number };
  stopped: { reason: StopReason; code: number };
};

/** The subset of the browser WebSocket used here, so tests can pass a fake. */
export interface WebSocketLike {
  binaryType: BinaryType;
  readonly readyState: number;
  onopen: ((ev: Event) => unknown) | null;
  onmessage: ((ev: MessageEvent) => unknown) | null;
  onclose: ((ev: CloseEvent) => unknown) | null;
  onerror: ((ev: Event) => unknown) | null;
  send(data: Uint8Array<ArrayBuffer>): void;
  close(code?: number, reason?: string): void;
}

export type WebSocketFactory = (url: string) => WebSocketLike;

export type Timers = {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
  now(): number;
};

export type ViewerConnectionOptions = {
  /** Absolute ws:// or wss:// URL. Default: /v1/viewer/ws on the page's origin. */
  url?: string;
  createWebSocket?: WebSocketFactory;
  timers?: Timers;
  random?: () => number;
  /** Default 0.5 s to 8 s, ±20 %. */
  backoff?: BackoffOptions;
  /** Ping period; default 20 s (PROTOCOL.md §1.5). */
  pingIntervalMs?: number;
  /** With no frame for this long the socket is considered dead; default 2.5 ping periods. */
  deadAfterMs?: number;
};

const OPEN = 1;

const defaultTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (id) => globalThis.clearInterval(id as ReturnType<typeof setInterval>),
  now: () => Date.now(),
};

/** ws(s)://<host>/v1/viewer/ws for the page's own origin. */
export function defaultViewerUrl(): string {
  const { protocol, host } = globalThis.location;
  return `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}/v1/viewer/ws`;
}

type Payload = ViewerFrame['payload'];

export class ViewerConnection extends Emitter<ViewerConnectionEvents> {
  private readonly url: string | undefined;
  private readonly createWebSocket: WebSocketFactory;
  private readonly timers: Timers;
  private readonly random: () => number;
  private readonly backoff: BackoffOptions;
  private readonly pingIntervalMs: number;
  private readonly deadAfterMs: number;

  private ws: WebSocketLike | null = null;
  private nextMsgId = 1n;
  private attempt = 0;
  private everOpened = false;
  private wantDevices = false;
  private joinedSession: string | null = null;
  private stopped = true;
  private retryTimer: unknown = null;
  private pingTimer: unknown = null;
  private lastFrameAt = 0;
  private current: ConnectionState = 'closed';

  constructor(options: ViewerConnectionOptions = {}) {
    super();
    this.url = options.url;
    this.createWebSocket = options.createWebSocket ?? ((url) => new WebSocket(url));
    this.timers = options.timers ?? defaultTimers;
    this.random = options.random ?? Math.random;
    this.backoff = options.backoff ?? { minMs: 500, maxMs: 8000, jitter: 0.2 };
    this.pingIntervalMs = options.pingIntervalMs ?? 20_000;
    this.deadAfterMs = options.deadAfterMs ?? this.pingIntervalMs * 2.5;
  }

  get state(): ConnectionState {
    return this.current;
  }

  /** Opens the socket and keeps it open until close() or a final close code. */
  connect(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.attempt = 0;
    this.everOpened = false;
    this.setState('connecting');
    this.open();
  }

  /** Closes for good (code 1000). */
  close(): void {
    this.stop('closed', CloseCode.normal);
  }

  /** Asks for DevicePresence of every device; repeated after every reconnect. */
  subscribeDevices(): void {
    this.wantDevices = true;
    if (this.ws?.readyState === OPEN) this.send({ case: 'subscribeDevices', value: create(SubscribeDevicesSchema) });
  }

  /**
   * Attaches this connection to a granted session (SessionJoin). The join is sent again after every
   * reconnect, so the session survives a short WebSocket drop (PROTOCOL.md §2.7).
   */
  joinSession(sessionId: string): void {
    this.joinedSession = sessionId;
    this.sendJoin();
  }

  /** Stops re-joining the session after reconnects; the server ends it through REST or timeouts. */
  leaveSession(sessionId: string): void {
    if (this.joinedSession === sessionId) this.joinedSession = null;
  }

  /** Relays a WebRTC signal to the agent. Returns false when the socket is not open. */
  sendSignal(signal: Signal): boolean {
    return this.send({ case: 'signal', value: signal }) !== 0n;
  }

  private sendJoin(): void {
    if (this.joinedSession && this.ws?.readyState === OPEN) {
      this.send({ case: 'sessionJoin', value: create(SessionJoinSchema, { sessionId: this.joinedSession }) });
    }
  }

  /** Sends one frame if the socket is open. Returns its msg_id, or 0n when nothing was sent. */
  protected send(payload: Payload, correlationId = 0n): bigint {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return 0n;
    const msgId = this.nextMsgId++;
    const frame = create(ViewerFrameSchema, {
      version: protocolVersion,
      msgId,
      correlationId,
      tsUnixMs: BigInt(this.timers.now()),
      payload,
    });
    ws.send(toBinary(ViewerFrameSchema, frame) as Uint8Array<ArrayBuffer>);
    return msgId;
  }

  private setState(state: ConnectionState): void {
    if (state === this.current) return;
    this.current = state;
    this.emit('state', { state, attempt: this.attempt });
  }

  private open(): void {
    const url = this.url ?? defaultViewerUrl();
    let ws: WebSocketLike;
    try {
      ws = this.createWebSocket(url);
    } catch {
      this.scheduleReconnect(undefined);
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    this.nextMsgId = 1n;
    ws.onopen = () => this.onOpen(ws);
    ws.onmessage = (ev) => this.onMessage(ws, ev);
    ws.onclose = (ev) => this.onClose(ws, ev.code);
    // An error is always followed by close, which decides what to do.
    ws.onerror = () => {};
  }

  private onOpen(ws: WebSocketLike): void {
    if (ws !== this.ws) return;
    const reconnect = this.everOpened;
    this.everOpened = true;
    this.attempt = 0;
    this.lastFrameAt = this.timers.now();
    this.setState('open');
    if (this.wantDevices) this.send({ case: 'subscribeDevices', value: create(SubscribeDevicesSchema) });
    this.sendJoin();
    this.pingTimer = this.timers.setInterval(() => this.tick(), this.pingIntervalMs);
    this.emit('open', { reconnect });
  }

  private tick(): void {
    if (this.timers.now() - this.lastFrameAt > this.deadAfterMs) {
      // Nothing heard for too long (e.g. the laptop slept): drop the socket and start again.
      this.drop();
      this.scheduleReconnect(undefined);
      return;
    }
    this.send({ case: 'ping', value: create(PingSchema, { tsMs: BigInt(this.timers.now()) }) });
  }

  private onMessage(ws: WebSocketLike, ev: MessageEvent): void {
    if (ws !== this.ws) return;
    this.lastFrameAt = this.timers.now();
    if (!(ev.data instanceof ArrayBuffer)) return; // the protocol only uses binary frames
    let frame: ViewerServerFrame;
    try {
      frame = fromBinary(ViewerServerFrameSchema, new Uint8Array(ev.data));
    } catch {
      return; // a frame we cannot read is ignored, never fatal
    }
    this.dispatch(frame);
  }

  /** Turns a server frame into an event. Subclasses may handle more payloads first. */
  protected dispatch(frame: ViewerServerFrame): void {
    const p = frame.payload;
    switch (p.case) {
      case 'devicePresence': {
        const d = p.value;
        this.emit('devicePresence', {
          deviceId: d.deviceId,
          state: presenceStateOf(d.state),
          since: new Date(Number(d.sinceMs)),
          lastSeen: d.lastSeenMs > 0n ? new Date(Number(d.lastSeenMs)) : null,
          activeSessionId: d.activeSessionId || null,
        });
        break;
      }
      case 'sessionReady':
        this.emit('sessionReady', { sessionId: p.value.sessionId });
        break;
      case 'sessionEnded':
        this.emit('sessionEnded', { sessionId: p.value.sessionId, reason: p.value.reason });
        break;
      case 'signal':
        this.emit('signal', p.value);
        break;
      case 'error':
        this.emit('error', { ...p.value, correlationId: frame.correlationId });
        break;
      case 'pong':
        this.emit('pong', { rttMs: Math.max(0, this.timers.now() - Number(p.value.tsMs)) });
        break;
      default:
        break; // unknown payloads are ignored (PROTOCOL.md §1.1)
    }
  }

  private onClose(ws: WebSocketLike, code: number): void {
    if (ws !== this.ws) return;
    this.drop();
    switch (code) {
      case CloseCode.unauthenticated:
        this.stop('unauthenticated', code);
        return;
      case CloseCode.forbidden:
        this.stop('forbidden', code);
        return;
      case CloseCode.replaced:
        this.stop('replaced', code);
        return;
      default:
        this.scheduleReconnect(code);
    }
  }

  /** Detaches and closes the current socket without emitting anything. */
  private drop(): void {
    if (this.pingTimer !== null) this.timers.clearInterval(this.pingTimer);
    this.pingTimer = null;
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
    try {
      ws.close(CloseCode.normal);
    } catch {
      // already closed
    }
  }

  private scheduleReconnect(code: number | undefined): void {
    if (this.stopped) return;
    let delay = backoffDelay(this.attempt, this.backoff, this.random);
    // A frame we sent was rejected: retrying at once would fail the same way.
    if (code === CloseCode.badRequest || code === CloseCode.tooBig) delay = Math.max(delay, this.backoff.maxMs);
    if (code === CloseCode.rateLimited) delay = Math.max(delay, 30_000);
    this.attempt++;
    this.setState(this.everOpened ? 'reconnecting' : 'connecting');
    this.retryTimer = this.timers.setTimeout(() => {
      this.retryTimer = null;
      if (!this.stopped) this.open();
    }, delay);
  }

  private stop(reason: StopReason, code: number): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.retryTimer !== null) this.timers.clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.drop();
    this.setState('closed');
    this.emit('stopped', { reason, code });
  }
}

export { SessionEndReason };
