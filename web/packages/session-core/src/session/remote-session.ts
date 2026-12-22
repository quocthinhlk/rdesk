// One control session in the browser: the WebRTC answerer of docs/PROTOCOL.md §2.4–2.7. The agent
// sends the offer with one video track and six DataChannels; this side answers, trickles ICE through
// the viewer WebSocket and asks for an ICE restart when the connection stays down.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  type AgentStatus,
  ClipboardMessageSchema,
  ClipboardOrigin,
  ControlMessageSchema,
  CursorStateSchema,
  IceCandidateSchema,
  IceRestartRequestSchema,
  type QualityPreset,
  SdpAnswerSchema,
  SessionEndReason,
  SetQualitySchema,
  type Signal,
  SignalSchema,
  type StatsReport,
} from '@rdesk/proto';
import { Emitter } from '../emitter.ts';
import type { Timers, ViewerConnection } from '../signaling/viewer-connection.ts';
import type { EncodedInput } from './input.ts';
import { type BytesSample, type NetworkStats, summarizeNetwork } from './network-stats.ts';

/** Largest clipboard text either side sends, in UTF-8 bytes (docs/PROTOCOL.md §2.8). */
export const maxClipboardBytes = 60 * 1024;

/** The Mac's pointer, which the viewer draws itself (cursor channel). */
export type RemoteCursor = {
  shapeId: number;
  /** PNG at one pixel per point. */
  png: Uint8Array;
  width: number;
  height: number;
  hotspotX: number;
  hotspotY: number;
  visible: boolean;
};

export type RemoteSessionState =
  /** Joined; waiting for the Mac to accept. */
  | 'waiting'
  /** The Mac accepted; WebRTC is being set up. */
  | 'connecting'
  | 'connected'
  /** The WebRTC connection dropped; an ICE restart is under way. */
  | 'reconnecting'
  | 'ended';

export type RemoteSessionEvents = {
  state: { state: RemoteSessionState };
  stream: { stream: MediaStream };
  stats: StatsReport;
  agentStatus: AgentStatus;
  /** Text copied on the Mac. Never log it (CLAUDE.md §7.3). */
  clipboard: { text: string };
  /** The pointer's look changed (or was sent again). */
  cursor: RemoteCursor;
  ended: { reason: SessionEndReason };
};

/** What the session needs from the viewer WebSocket. */
export type SessionSignaling = Pick<ViewerConnection, 'on' | 'joinSession' | 'leaveSession' | 'sendSignal'>;

export type RemoteSessionOptions = {
  connection: SessionSignaling;
  sessionId: string;
  /** From the SessionGrant (STUN and short-lived TURN credentials). */
  iceServers: RTCIceServer[];
  createPeerConnection?: (config: RTCConfiguration) => RTCPeerConnection;
  timers?: Pick<Timers, 'setTimeout' | 'clearTimeout'>;
  /** How long the connection may stay disconnected before an ICE restart; default 5 s. */
  restartAfterMs?: number;
};

/** Motion is dropped rather than queued once this much waits in the channel. */
const maxMotionBuffered = 64 * 1024;

export class RemoteSession extends Emitter<RemoteSessionEvents> {
  readonly sessionId: string;
  private readonly connection: SessionSignaling;
  private readonly iceServers: RTCIceServer[];
  private readonly createPeerConnection: (config: RTCConfiguration) => RTCPeerConnection;
  private readonly timers: Pick<Timers, 'setTimeout' | 'clearTimeout'>;
  private readonly restartAfterMs: number;

  private pc: RTCPeerConnection | null = null;
  private readonly channels = new Map<string, RTCDataChannel>();
  private pendingCandidates: RTCIceCandidateInit[] = [];
  /** Signals are applied one after another: an answer must be set before its candidates. */
  private queue: Promise<void> = Promise.resolve();
  private restartTimer: unknown = null;
  private current: RemoteSessionState = 'waiting';
  private offs: (() => void)[] = [];
  private started = false;
  /** The viewer's preset, sent again whenever the control channel opens. */
  private quality: QualityPreset | null = null;
  private currentStream: MediaStream | null = null;
  private clipboardSeq = 0n;
  /** The text both sides have now, so that it is not sent back where it came from. */
  private clipboardSynced: string | null = null;
  private readonly clipboardWaiters = new Map<bigint, (acked: boolean) => void>();
  private bytesSample: BytesSample | null = null;

  constructor(options: RemoteSessionOptions) {
    super();
    this.sessionId = options.sessionId;
    this.connection = options.connection;
    this.iceServers = options.iceServers;
    this.createPeerConnection = options.createPeerConnection ?? ((config) => new RTCPeerConnection(config));
    this.timers = options.timers ?? {
      setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
      clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
    };
    this.restartAfterMs = options.restartAfterMs ?? 5000;
  }

  get state(): RemoteSessionState {
    return this.current;
  }

  /** The video of the Mac, once the track arrived. */
  get stream(): MediaStream | null {
    return this.currentStream;
  }

  /** Joins the session and starts listening for the agent's offer. */
  start(): void {
    if (this.started) return;
    this.started = true;
    const c = this.connection;
    this.offs = [
      c.on('sessionReady', ({ sessionId }) => {
        if (sessionId === this.sessionId && this.current === 'waiting') this.setState('connecting');
      }),
      c.on('signal', (signal) => {
        if (signal.sessionId === this.sessionId) this.enqueue(() => this.onSignal(signal));
      }),
      c.on('sessionEnded', ({ sessionId, reason }) => {
        if (sessionId === this.sessionId) this.finish(reason);
      }),
    ];
    c.joinSession(this.sessionId);
  }

  /** Leaves the session locally (the page went away). Ending it on the server is the caller's job. */
  close(): void {
    this.finish(SessionEndReason.USER_DISCONNECT, false);
  }

  /** Sends one encoded input event; motion is dropped when the channel is backed up. */
  sendInput(input: EncodedInput): boolean {
    const ch = this.channels.get(input.channel);
    if (ch?.readyState !== 'open') return false;
    if (input.channel === 'input-motion' && ch.bufferedAmount > maxMotionBuffered) return false;
    ch.send(input.bytes);
    return true;
  }

  /**
   * Puts text on the Mac's clipboard. Resolves true once the Mac wrote it (ClipboardAck), false
   * when it cannot be sent or no ack came within `timeoutMs`. Text the Mac already has resolves
   * true at once.
   */
  sendClipboardText(text: string, timeoutMs = 1000): Promise<boolean> {
    if (text === this.clipboardSynced) return Promise.resolve(true);
    const ch = this.channels.get('clipboard');
    const data = new TextEncoder().encode(text);
    if (ch?.readyState !== 'open' || data.byteLength === 0 || data.byteLength > maxClipboardBytes) {
      return Promise.resolve(false);
    }
    this.clipboardSeq += 1n;
    const seq = this.clipboardSeq;
    this.clipboardSynced = text;
    const msg = create(ClipboardMessageSchema, {
      payload: {
        case: 'update',
        value: { seq, origin: ClipboardOrigin.VIEWER, items: [{ mime: 'text/plain', data }] },
      },
    });
    ch.send(toBinary(ClipboardMessageSchema, msg) as Uint8Array<ArrayBuffer>);
    return new Promise((resolve) => {
      const timer = this.timers.setTimeout(() => {
        this.clipboardWaiters.delete(seq);
        resolve(false);
      }, timeoutMs);
      this.clipboardWaiters.set(seq, (acked) => {
        this.timers.clearTimeout(timer);
        resolve(acked);
      });
    });
  }

  /** The media path, round trip and video bitrate since the previous call; null before connecting. */
  async networkStats(): Promise<NetworkStats | null> {
    const pc = this.pc;
    if (!pc) return null;
    const report = await pc.getStats();
    const { stats, sample } = summarizeNetwork(
      report as unknown as Parameters<typeof summarizeNetwork>[0],
      this.bytesSample,
    );
    this.bytesSample = sample;
    return stats;
  }

  /** Asks the agent for another quality preset; kept and sent again when the control channel opens. */
  setQuality(preset: QualityPreset): boolean {
    this.quality = preset;
    return this.sendQuality();
  }

  private sendQuality(): boolean {
    const ch = this.channels.get('control');
    const preset = this.quality;
    if (ch?.readyState !== 'open' || preset === null) return false;
    const msg = create(ControlMessageSchema, {
      payload: { case: 'setQuality', value: create(SetQualitySchema, { preset }) },
    });
    ch.send(toBinary(ControlMessageSchema, msg) as Uint8Array<ArrayBuffer>);
    return true;
  }

  // --- signaling -----------------------------------------------------------------------------

  private enqueue(task: () => Promise<void>): void {
    this.queue = this.queue.then(task).catch(() => {
      // A signal that cannot be applied is dropped; ICE restart or the agent's timeout recovers.
    });
  }

  private async onSignal(signal: Signal): Promise<void> {
    if (this.current === 'ended') return;
    const p = signal.payload;
    switch (p.case) {
      case 'offer': {
        const pc = this.ensurePeer();
        await pc.setRemoteDescription({ type: 'offer', sdp: p.value.sdp });
        const pending = this.pendingCandidates;
        this.pendingCandidates = [];
        for (const c of pending) await pc.addIceCandidate(c).catch(() => {});
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (this.current === 'waiting') this.setState('connecting');
        this.signal({ case: 'answer', value: create(SdpAnswerSchema, { sdp: answer.sdp ?? '' }) });
        break;
      }
      case 'candidate': {
        const init: RTCIceCandidateInit = {
          candidate: p.value.candidate,
          sdpMid: p.value.sdpMid || null,
          sdpMLineIndex: p.value.sdpMlineIndex,
        };
        if (this.pc?.remoteDescription) {
          await this.pc.addIceCandidate(init).catch(() => {});
        } else {
          this.pendingCandidates.push(init);
        }
        break;
      }
      default:
        break; // answers and restart requests only travel the other way
    }
  }

  private signal(payload: Signal['payload']): void {
    this.connection.sendSignal(create(SignalSchema, { sessionId: this.sessionId, payload }));
  }

  // --- peer connection -----------------------------------------------------------------------

  private ensurePeer(): RTCPeerConnection {
    if (this.pc) return this.pc;
    const pc = this.createPeerConnection({ iceServers: this.iceServers, bundlePolicy: 'max-bundle' });
    this.pc = pc;
    pc.onicecandidate = (ev) => {
      const c = ev.candidate;
      if (!c?.candidate) return;
      this.signal({
        case: 'candidate',
        value: create(IceCandidateSchema, {
          candidate: c.candidate,
          sdpMid: c.sdpMid ?? '',
          sdpMlineIndex: c.sdpMLineIndex ?? 0,
        }),
      });
    };
    pc.ontrack = (ev) => {
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      this.currentStream = stream;
      this.emit('stream', { stream });
    };
    pc.ondatachannel = (ev) => this.addChannel(ev.channel);
    pc.onconnectionstatechange = () => this.onConnectionState(pc.connectionState);
    return pc;
  }

  private addChannel(ch: RTCDataChannel): void {
    ch.binaryType = 'arraybuffer';
    this.channels.set(ch.label, ch);
    if (ch.label === 'control') {
      ch.onmessage = (ev) => this.onControl(ev.data);
      if (ch.readyState === 'open') this.sendQuality();
      else ch.onopen = () => this.sendQuality();
    }
    if (ch.label === 'clipboard') ch.onmessage = (ev) => this.onClipboard(ch, ev.data);
    if (ch.label === 'cursor') ch.onmessage = (ev) => this.onCursor(ev.data);
  }

  private onClipboard(ch: RTCDataChannel, data: unknown): void {
    if (!(data instanceof ArrayBuffer)) return;
    let msg: ReturnType<typeof fromBinary<typeof ClipboardMessageSchema>>;
    try {
      msg = fromBinary(ClipboardMessageSchema, new Uint8Array(data));
    } catch {
      return;
    }
    const p = msg.payload;
    if (p.case === 'ack') {
      this.clipboardWaiters.get(p.value.seq)?.(true);
      this.clipboardWaiters.delete(p.value.seq);
      return;
    }
    if (p.case !== 'update') return;
    const item = p.value.items.find((i) => i.mime.startsWith('text/plain'));
    if (item && item.data.byteLength <= maxClipboardBytes) {
      const text = new TextDecoder().decode(item.data);
      if (text !== '' && text !== this.clipboardSynced) {
        this.clipboardSynced = text;
        this.emit('clipboard', { text });
      }
    }
    const ack = create(ClipboardMessageSchema, { payload: { case: 'ack', value: { seq: p.value.seq } } });
    if (ch.readyState === 'open') ch.send(toBinary(ClipboardMessageSchema, ack) as Uint8Array<ArrayBuffer>);
  }

  private onCursor(data: unknown): void {
    if (!(data instanceof ArrayBuffer)) return;
    try {
      const c = fromBinary(CursorStateSchema, new Uint8Array(data));
      this.emit('cursor', {
        shapeId: c.shapeId,
        png: c.imagePng,
        width: c.width,
        height: c.height,
        hotspotX: c.hotspotX,
        hotspotY: c.hotspotY,
        visible: c.visible,
      });
    } catch {
      // A damaged message is dropped; the agent sends the pointer again every second.
    }
  }

  private onControl(data: unknown): void {
    if (!(data instanceof ArrayBuffer)) return;
    let msg: ReturnType<typeof fromBinary<typeof ControlMessageSchema>>;
    try {
      msg = fromBinary(ControlMessageSchema, new Uint8Array(data));
    } catch {
      return;
    }
    const p = msg.payload;
    if (p.case === 'statsReport') this.emit('stats', p.value);
    if (p.case === 'agentStatus') this.emit('agentStatus', p.value);
  }

  private onConnectionState(state: RTCPeerConnectionState): void {
    if (this.current === 'ended') return;
    switch (state) {
      case 'connected':
        this.clearRestart();
        this.setState('connected');
        break;
      case 'disconnected':
        if (this.current === 'connected') this.setState('reconnecting');
        this.scheduleRestart(this.restartAfterMs);
        break;
      case 'failed':
        this.setState('reconnecting');
        this.scheduleRestart(0);
        break;
      default:
        break;
    }
  }

  /** Asks the agent for a new offer with ICE restart (PROTOCOL.md §2.5). */
  private scheduleRestart(delayMs: number): void {
    if (this.restartTimer !== null) return;
    this.restartTimer = this.timers.setTimeout(() => {
      this.restartTimer = null;
      const state = this.pc?.connectionState;
      if (this.current === 'ended' || state === 'connected') return;
      this.signal({ case: 'iceRestartRequest', value: create(IceRestartRequestSchema) });
    }, delayMs);
  }

  private clearRestart(): void {
    if (this.restartTimer === null) return;
    this.timers.clearTimeout(this.restartTimer);
    this.restartTimer = null;
  }

  // --- teardown ------------------------------------------------------------------------------

  private finish(reason: SessionEndReason, notify = true): void {
    if (this.current === 'ended') return;
    this.clearRestart();
    for (const off of this.offs) off();
    this.offs = [];
    this.connection.leaveSession(this.sessionId);
    for (const ch of this.channels.values()) ch.close();
    this.channels.clear();
    for (const done of this.clipboardWaiters.values()) done(false);
    this.clipboardWaiters.clear();
    this.pc?.close();
    this.pc = null;
    this.setState('ended');
    if (notify) this.emit('ended', { reason });
  }

  private setState(state: RemoteSessionState): void {
    if (state === this.current) return;
    this.current = state;
    this.emit('state', { state });
  }
}
