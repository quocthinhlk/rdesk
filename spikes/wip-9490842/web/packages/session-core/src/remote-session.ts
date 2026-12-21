// Remote session: joins a signaling session, establishes WebRTC (P2P or TURN)
// for the remote desktop stream, and drives reconnects. Framework-free (ADR-0008).
import { create } from '@rdesk/proto';
import { SignalSchema } from '@rdesk/proto';
import type { Signal } from '@rdesk/proto';
import type { ViewerConnection } from './signaling/viewer-connection.ts';
import type { RemoteSessionState, RemoteSessionEndReason } from './types.ts';
import { Emitter } from './emitter.ts';

export type { RemoteSessionState } from './types.ts';
export type { RemoteSessionEndReason } from './types.ts';

/** Media path of the WebRTC transport. */
export type ConnectionType =
  | 'P2P_UDP'
  | 'P2P_TCP'
  | 'TURN_UDP'
  | 'TURN_TCP'
  | 'TURN_TLS';

/** Why the connection stopped permanently. */
export type StopReason = 'closed' | 'unauthenticated' | 'forbidden' | 'replaced';

function reasonToServer(r: RemoteSessionEndReason): import('@rdesk/proto').SessionEndReason {
  switch (r) {
    case 'user_disconnect': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_USER_DISCONNECT;
    case 'agent_disconnect': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_AGENT_DISCONNECT;
    case 'taken_over': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_TAKEN_OVER;
    case 'agent_timeout': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_AGENT_TIMEOUT;
    case 'ice_failed': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_ICE_FAILED;
    case 'viewer_lost': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_VIEWER_LOST;
    case 'agent_lost': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_AGENT_LOST;
    case 'max_duration': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_MAX_DURATION;
    case 'device_revoked': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_DEVICE_REVOKED;
    case 'server_shutdown': return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_SERVER_SHUTDOWN;
    default: return import('@rdesk/proto').SessionEndReason.SESSION_END_REASON_ERROR;
  }
}
