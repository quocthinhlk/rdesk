import type { ActiveSession, SessionGrant } from '@rdesk/api-client';
import { api, isApiError } from '../lib/api.ts';
import { rememberGrant } from '../session/grant-store.ts';

export type ConnectResult =
  { kind: 'granted'; grant: SessionGrant } | { kind: 'busy'; holder: ActiveSession | null } | { kind: 'unavailable' };

/** POST /v1/devices/{id}/sessions; the two 409 cases are results, not errors. */
export async function createSession(deviceId: string): Promise<ConnectResult> {
  try {
    const { data } = await api.POST('/v1/devices/{id}/sessions', { params: { path: { id: deviceId } } });
    if (!data) throw new Error('empty session grant');
    rememberGrant(data);
    return { kind: 'granted', grant: data };
  } catch (err) {
    if (isApiError(err, 'session_active')) {
      const holder = err.problem?.holder as ActiveSession | undefined;
      return { kind: 'busy', holder: holder ?? null };
    }
    if (isApiError(err, 'device_unavailable')) return { kind: 'unavailable' };
    throw err;
  }
}

/** POST /v1/devices/{id}/sessions/takeover with a fresh TOTP code. */
export async function takeoverSession(deviceId: string, totpCode: string): Promise<SessionGrant> {
  const { data } = await api.POST('/v1/devices/{id}/sessions/takeover', {
    params: { path: { id: deviceId } },
    body: { totp_code: totpCode },
  });
  if (!data) throw new Error('empty session grant');
  rememberGrant(data);
  return data;
}

export const sessionPath = (deviceId: string, sessionId: string) => `/devices/${deviceId}/session/${sessionId}`;
