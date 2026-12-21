// Session-core types (framework-free, ADR-0008).
// No React import.

import type { Signal } from '@rdesk/proto';

export type RemoteSessionState =
  | 'idle'
  | 'joining'
  | 'negotiating'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended';

export type RemoteSessionEndReason =
  | 'user_disconnect'
  | 'agent_disconnect'
  | 'taken_over'
  | 'agent_timeout'
  | 'ice_failed'
  | 'viewer_lost'
  | 'agent_lost'
  | 'max_duration'
  | 'device_revoked'
  | 'server_shutdown'
  | 'error';

export type ConnectionType =
  | 'P2P_UDP'
  | 'P2P_TCP'
  | 'TURN_UDP'
  | 'TURN_TCP'
  | 'TURN_TLS';

/** Interface every signaling connection used by RemoteSession must satisfy. */
export interface RemoteSessionConnection {
  /** Sends a frame payload on the wire. */
  sendFrame(payload: unknown, correlationId?: bigint): bigint;
  /** Subscribes to inbound signals. */
  onSignal(listener: (signal: Signal) => void): void;
  /** Convenience: send a Signal payload. */
  sendSignal(signal: Signal): void;
  /** Convenience: send a SessionJoin frame payload. */
  sendSessionJoin(sessionId: string): void;
}

export interface RemoteSessionEvents {
  state: { state: RemoteSessionState; reason?: RemoteSessionEndReason };
  connected: { stream: MediaStream; connectionType: ConnectionType };
  signal: Signal;
  error: { code: string; message: string };
  ended: { reason: RemoteSessionEndReason };
}

export interface RemoteSessionOptions {
  /** Signaling connection (P11). */
  connection: RemoteSessionConnection;
  /** STUN/TURN servers passed to RTCPeerConnection. */
  iceServers: RTCIceServer[];
  /** When ICE `disconnected` persists beyond this, send IceRestartRequest (default 3000 ms). */
  iceRestartAfterMs?: number;
  /** Grace window for rejoining after `failed` (default 30000 ms). */
  rejoinGraceMs?: number;
}
