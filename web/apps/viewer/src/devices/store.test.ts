import type { Device } from '@rdesk/api-client';
import type { DevicePresenceEvent } from '@rdesk/session-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDevicesStore } from './store.ts';

const t0 = '2026-12-19T10:00:00Z';
const t1 = '2026-12-19T10:05:00Z';

function device(over: Partial<Device> = {}): Device {
  return {
    id: 'd1',
    name: 'MacBook',
    platform: 'macos',
    os_version: '26.4.1',
    agent_version: '0.1.0 (1)',
    status: 'active',
    access_expires_at: null,
    presence: { state: 'online', since: t0, last_seen_at: t0 },
    active_session: null,
    ...over,
  };
}

function presence(over: Partial<DevicePresenceEvent> = {}): DevicePresenceEvent {
  return {
    deviceId: 'd1',
    state: 'sleep',
    since: new Date(t1),
    lastSeen: new Date(t1),
    activeSessionId: null,
    ...over,
  };
}

let store: ReturnType<typeof createDevicesStore>;
beforeEach(() => {
  store = createDevicesStore();
});

describe('devices store', () => {
  it('loads the REST list in order and hides revoked devices', () => {
    store.getState().setSnapshot([device({ id: 'b' }), device({ id: 'x', status: 'revoked' }), device({ id: 'a' })]);
    const s = store.getState();
    expect(s.loaded).toBe(true);
    expect(s.order).toEqual(['b', 'a']);
    expect(s.devices.b?.presence).toEqual({ state: 'online', since: new Date(t0), lastSeen: new Date(t0) });
    expect(s.devices.b?.osVersion).toBe('26.4.1');
  });

  it('applies presence events', () => {
    store.getState().setSnapshot([device()]);
    const needsDetail = store.getState().applyPresence(presence());
    expect(needsDetail).toBe(false);
    expect(store.getState().devices.d1?.presence).toEqual({
      state: 'sleep',
      since: new Date(t1),
      lastSeen: new Date(t1),
    });
  });

  it('asks for details of an unknown device', () => {
    store.getState().setSnapshot([]);
    expect(store.getState().applyPresence(presence({ deviceId: 'new' }))).toBe(true);
    expect(store.getState().devices.new).toBeUndefined();
    store.getState().upsert(device({ id: 'new' }));
    expect(store.getState().order).toEqual(['new']);
  });

  it('tracks sessions announced by events and fills in their details from REST', () => {
    store.getState().setSnapshot([device()]);
    expect(store.getState().applyPresence(presence({ state: 'online', activeSessionId: 's1' }))).toBe(true);
    expect(store.getState().devices.d1?.session).toEqual({ id: 's1', startedAt: null, userAgent: null });

    // The same session again needs nothing more.
    expect(store.getState().applyPresence(presence({ state: 'online', activeSessionId: 's1' }))).toBe(false);

    // REST reply with an older presence still fills the session details.
    store.getState().upsert(device({ active_session: { id: 's1', started_at: t1, user_agent: 'Chrome' } }));
    const d = store.getState().devices.d1;
    expect(d?.presence.state).toBe('online');
    expect(d?.presence.since).toEqual(new Date(t1));
    expect(d?.session).toEqual({ id: 's1', startedAt: new Date(t1), userAgent: 'Chrome' });

    // The session ends.
    store.getState().applyPresence(presence({ state: 'online', activeSessionId: null }));
    expect(store.getState().devices.d1?.session).toBeNull();
  });

  it('keeps presence newer than a late REST snapshot', () => {
    store.getState().setSnapshot([device()]);
    store.getState().applyPresence(presence({ state: 'offline', since: new Date(t1) }));
    // A snapshot requested before the event arrives afterwards.
    store.getState().setSnapshot([device({ name: 'Renamed' })]);
    const d = store.getState().devices.d1;
    expect(d?.presence.state).toBe('offline');
    expect(d?.name).toBe('Renamed');
  });

  it('accepts a newer REST snapshot', () => {
    store.getState().setSnapshot([device()]);
    store.getState().setSnapshot([device({ presence: { state: 'offline', since: t1, last_seen_at: t1 } })]);
    expect(store.getState().devices.d1?.presence.state).toBe('offline');
  });

  it('drops devices missing from a snapshot or revoked later', () => {
    store.getState().setSnapshot([device(), device({ id: 'd2' })]);
    store.getState().setSnapshot([device()]);
    expect(store.getState().order).toEqual(['d1']);
    store.getState().upsert(device({ status: 'revoked' }));
    expect(store.getState().order).toEqual([]);
  });

  it('clears only the session that was ended', () => {
    store.getState().setSnapshot([device({ active_session: { id: 's1', started_at: t0, user_agent: '' } })]);
    store.getState().clearSession('d1', 'other');
    expect(store.getState().devices.d1?.session?.id).toBe('s1');
    store.getState().clearSession('d1', 's1');
    expect(store.getState().devices.d1?.session).toBeNull();
  });

  it('records the realtime state and resets', () => {
    store.getState().setSnapshot([device()]);
    store.getState().setRealtime('reconnecting');
    expect(store.getState().realtime).toBe('reconnecting');
    store.getState().reset();
    expect(store.getState()).toMatchObject({ devices: {}, order: [], loaded: false, realtime: 'closed' });
  });
});
