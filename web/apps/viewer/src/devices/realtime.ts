// Bridges the framework-free ViewerConnection to the device store and TanStack Query.
import type { Device } from '@rdesk/api-client';
import { ViewerConnection } from '@rdesk/session-core';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { signedOut } from '../auth/me.ts';
import { setNotice } from '../auth/notice.ts';
import { api, isApiError } from '../lib/api.ts';
import { queryClient, queryKeys } from '../lib/query.ts';
import { devicesStore } from './store.ts';

/** The viewer WebSocket of the signed-in user. Opened by the app shell, closed on sign-out. */
export const viewerConnection = new ViewerConnection();

async function fetchDevices(): Promise<Device[]> {
  const { data } = await api.GET('/v1/devices');
  const list = data ?? [];
  devicesStore.getState().setSnapshot(list);
  return list;
}

/** REST details of one device, after an event mentioned something the store does not know. */
async function refreshDevice(id: string) {
  try {
    const { data } = await api.GET('/v1/devices/{id}', { params: { path: { id } } });
    if (data) devicesStore.getState().upsert(data);
  } catch (err) {
    if (isApiError(err, 'not_found')) devicesStore.getState().remove(id);
  }
}

/** The device list query: loaded once, refetched only after the WebSocket reconnects. */
export function useDevicesQuery() {
  return useQuery({ queryKey: queryKeys.devices, queryFn: fetchDevices });
}

/** Keeps the WebSocket open while the signed-in app is mounted and feeds the device store. */
export function useRealtimeDevices() {
  useEffect(() => {
    const conn = viewerConnection;
    const store = devicesStore.getState();
    const offs = [
      conn.on('state', ({ state }) => store.setRealtime(state)),
      conn.on('devicePresence', (ev) => {
        if (store.applyPresence(ev)) void refreshDevice(ev.deviceId);
      }),
      conn.on('open', ({ reconnect }) => {
        // Events may have been missed while the socket was down; the server also resends the
        // presence of every device after SubscribeDevices.
        if (reconnect) void queryClient.invalidateQueries({ queryKey: queryKeys.devices });
      }),
      conn.on('stopped', ({ reason }) => {
        if (reason === 'unauthenticated') {
          setNotice('expired');
          signedOut();
        }
        // 4409 on the viewer socket means this tab's session was taken over; the device list
        // still needs live presence, so connect again.
        if (reason === 'replaced') conn.connect();
      }),
    ];
    conn.subscribeDevices();
    conn.connect();
    return () => {
      for (const off of offs) off();
      conn.close();
    };
  }, []);
}
