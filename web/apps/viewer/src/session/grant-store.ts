// The ICE servers of a SessionGrant live only in the tab that created the session (sessionStorage),
// so the session page can be opened by navigation or reloaded. TURN credentials expire within hours.
import type { SessionGrant } from '@rdesk/api-client';

const key = (sessionId: string) => `rdesk.grant.${sessionId}`;

export function rememberGrant(grant: SessionGrant): void {
  try {
    sessionStorage.setItem(key(grant.session_id), JSON.stringify(grant.ice_servers));
  } catch {
    // Storage may be full or disabled; the session then falls back to no ICE servers.
  }
}

export function iceServersFor(sessionId: string): RTCIceServer[] {
  try {
    const raw = sessionStorage.getItem(key(sessionId));
    if (!raw) return [];
    const list = JSON.parse(raw) as SessionGrant['ice_servers'];
    return list.map((s) => {
      const server: RTCIceServer = { urls: s.urls };
      if (s.username) server.username = s.username;
      if (s.credential) server.credential = s.credential;
      return server;
    });
  } catch {
    return [];
  }
}

export function forgetGrant(sessionId: string): void {
  try {
    sessionStorage.removeItem(key(sessionId));
  } catch {
    // nothing to clean up
  }
}
