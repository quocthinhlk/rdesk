// Devices of the organization: the REST list (first load and after every reconnect) merged with
// DevicePresence events from the viewer WebSocket. Framework-free apart from the React hook.
import type { Device } from '@rdesk/api-client';
import type { ConnectionState, DevicePresenceEvent, PresenceState } from '@rdesk/session-core';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

export type DeviceSession = {
  id: string;
  /** Null until the REST details of a session announced by an event arrive. */
  startedAt: Date | null;
  userAgent: string | null;
};

export type DeviceView = {
  id: string;
  name: string;
  platform: string;
  osVersion: string;
  agentVersion: string;
  status: Device['status'];
  presence: { state: PresenceState; since: Date; lastSeen: Date | null };
  session: DeviceSession | null;
};

export type DevicesState = {
  devices: Record<string, DeviceView>;
  /** Display order: the order of the REST list, new devices last. */
  order: string[];
  /** True once the REST list was loaded. */
  loaded: boolean;
  realtime: ConnectionState;
};

export type DevicesActions = {
  /** Replaces the list with a REST snapshot. Devices missing from it are dropped. */
  setSnapshot(list: Device[]): void;
  /** Adds or refreshes one device from REST. */
  upsert(device: Device): void;
  remove(id: string): void;
  /**
   * Applies a presence event. Returns true when REST details are needed: the device is unknown,
   * or it has a new session whose start time and browser the event does not carry.
   */
  applyPresence(ev: DevicePresenceEvent): boolean;
  /** Forgets a session we just ended, before the presence event confirms it. */
  clearSession(deviceId: string, sessionId: string): void;
  setRealtime(state: ConnectionState): void;
  reset(): void;
};

export type DevicesStore = DevicesState & DevicesActions;

const initial: DevicesState = { devices: {}, order: [], loaded: false, realtime: 'closed' };

export function viewFromApi(d: Device): DeviceView {
  return {
    id: d.id,
    name: d.name,
    platform: d.platform,
    osVersion: d.os_version,
    agentVersion: d.agent_version,
    status: d.status,
    presence: {
      state: d.presence.state,
      since: new Date(d.presence.since),
      lastSeen: d.presence.last_seen_at ? new Date(d.presence.last_seen_at) : null,
    },
    session: d.active_session
      ? {
          id: d.active_session.id,
          startedAt: new Date(d.active_session.started_at),
          userAgent: d.active_session.user_agent,
        }
      : null,
  };
}

/**
 * Merges a REST view into what the store has. A REST reply can be older than an event that
 * arrived while it was in flight: presence whose `since` is newer than the reply's is kept, and
 * the reply only fills in details of the same session.
 */
function merge(current: DeviceView | undefined, incoming: DeviceView): DeviceView {
  if (!current || current.presence.since.getTime() <= incoming.presence.since.getTime()) return incoming;
  const session = current.session && incoming.session?.id === current.session.id ? incoming.session : current.session;
  return { ...incoming, presence: current.presence, session };
}

const visible = (d: Device) => d.status !== 'revoked';

export function createDevicesStore() {
  return createStore<DevicesStore>()((set, get) => ({
    ...initial,

    setSnapshot(list) {
      const { devices } = get();
      const next: Record<string, DeviceView> = {};
      const order: string[] = [];
      for (const d of list.filter(visible)) {
        next[d.id] = merge(devices[d.id], viewFromApi(d));
        order.push(d.id);
      }
      set({ devices: next, order, loaded: true });
    },

    upsert(device) {
      if (!visible(device)) {
        get().remove(device.id);
        return;
      }
      const { devices, order } = get();
      set({
        devices: { ...devices, [device.id]: merge(devices[device.id], viewFromApi(device)) },
        order: order.includes(device.id) ? order : [...order, device.id],
      });
    },

    remove(id) {
      const { devices, order } = get();
      if (!devices[id]) return;
      const { [id]: _, ...rest } = devices;
      set({ devices: rest, order: order.filter((x) => x !== id) });
    },

    applyPresence(ev) {
      const { devices } = get();
      const current = devices[ev.deviceId];
      if (!current) return true;
      let needsDetail = false;
      let session: DeviceSession | null = null;
      if (ev.activeSessionId) {
        if (current.session?.id === ev.activeSessionId) {
          session = current.session;
        } else {
          session = { id: ev.activeSessionId, startedAt: null, userAgent: null };
          needsDetail = true;
        }
      }
      set({
        devices: {
          ...devices,
          [ev.deviceId]: { ...current, presence: { state: ev.state, since: ev.since, lastSeen: ev.lastSeen }, session },
        },
      });
      return needsDetail;
    },

    clearSession(deviceId, sessionId) {
      const { devices } = get();
      const current = devices[deviceId];
      if (current?.session?.id !== sessionId) return;
      set({ devices: { ...devices, [deviceId]: { ...current, session: null } } });
    },

    setRealtime(realtime) {
      set({ realtime });
    },

    reset() {
      set(initial);
    },
  }));
}

export const devicesStore = createDevicesStore();

export function useDevices<T>(selector: (s: DevicesStore) => T): T {
  return useStore(devicesStore, selector);
}
