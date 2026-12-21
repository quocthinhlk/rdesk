// Bridges the framework-free RemoteSession to React. Sessions live in a small registry so that a
// quick unmount and remount of the page (React StrictMode, a route re-render) keeps the same
// WebRTC connection; leaving the page for good ends the session on the server.
import type { AgentStatus, SessionEndReason, StatsReport } from '@rdesk/proto';
import { RemoteSession, type RemoteSessionState } from '@rdesk/session-core';
import { useEffect, useState } from 'react';
import { viewerConnection } from '../devices/realtime.ts';
import { endSession } from '../devices/session-panel.tsx';
import { forgetGrant, iceServersFor } from './grant-store.ts';

type Entry = {
  session: RemoteSession;
  deviceId: string;
  refs: number;
  closeTimer: ReturnType<typeof setTimeout> | null;
};

const registry = new Map<string, Entry>();
/** How long an unmounted session waits for its page to come back before it ends. */
const releaseDelayMs = 300;

/** The session for a page; created and joined on first use. Unused, it ends after a short delay. */
function sessionFor(deviceId: string, sessionId: string): RemoteSession {
  const existing = registry.get(sessionId);
  if (existing) return existing.session;
  const session = new RemoteSession({ connection: viewerConnection, sessionId, iceServers: iceServersFor(sessionId) });
  const entry: Entry = { session, deviceId, refs: 0, closeTimer: null };
  registry.set(sessionId, entry);
  session.start();
  scheduleClose(sessionId, entry);
  return session;
}

function acquire(sessionId: string): void {
  const entry = registry.get(sessionId);
  if (!entry) return;
  if (entry.closeTimer) clearTimeout(entry.closeTimer);
  entry.closeTimer = null;
  entry.refs++;
}

function release(sessionId: string): void {
  const entry = registry.get(sessionId);
  if (!entry) return;
  entry.refs--;
  if (entry.refs <= 0) scheduleClose(sessionId, entry);
}

function scheduleClose(sessionId: string, entry: Entry): void {
  if (entry.closeTimer) clearTimeout(entry.closeTimer);
  entry.closeTimer = setTimeout(() => {
    if (registry.get(sessionId) !== entry || entry.refs > 0) return;
    registry.delete(sessionId);
    forgetGrant(sessionId);
    const live = entry.session.state !== 'ended';
    entry.session.close();
    // The user left the page: end the session so the Mac stops capturing.
    if (live) void endSession(entry.deviceId, sessionId).catch(() => {});
  }, releaseDelayMs);
}

/** A reload or a closed tab ends the live sessions; keepalive lets the request outlive the page. */
function endAllOnPageHide(): void {
  for (const [id, entry] of registry) {
    if (entry.session.state === 'ended') continue;
    void fetch(`/v1/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      keepalive: true,
      credentials: 'same-origin',
      headers: { 'X-RDesk-Request': '1' },
    }).catch(() => {});
  }
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', endAllOnPageHide);

export type RemoteSessionView = {
  session: RemoteSession;
  state: RemoteSessionState;
  stream: MediaStream | null;
  stats: StatsReport | null;
  agentStatus: AgentStatus | null;
  endReason: SessionEndReason | null;
};

/** The session of the page, created on first use and ended when the page goes away. */
export function useRemoteSession(deviceId: string, sessionId: string): RemoteSessionView {
  const session = sessionFor(deviceId, sessionId);
  const [state, setState] = useState<RemoteSessionState>(session.state);
  const [stream, setStream] = useState<MediaStream | null>(session.stream);
  const [stats, setStats] = useState<StatsReport | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [endReason, setEndReason] = useState<SessionEndReason | null>(null);

  useEffect(() => {
    acquire(sessionId);
    setState(session.state);
    setStream(session.stream);
    const offs = [
      session.on('state', (e) => setState(e.state)),
      session.on('stream', (e) => setStream(e.stream)),
      session.on('stats', setStats),
      session.on('agentStatus', setAgentStatus),
      session.on('ended', (e) => setEndReason(e.reason)),
    ];
    return () => {
      for (const off of offs) off();
      release(sessionId);
    };
  }, [sessionId, session]);

  return { session, state, stream, stats, agentStatus, endReason };
}
