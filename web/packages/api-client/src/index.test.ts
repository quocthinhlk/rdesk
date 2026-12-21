import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, isApiError, unwrap } from './index.ts';

type Seen = { method: string; url: string; headers: Headers; credentials: RequestCredentials };

function fakeServer(reply: (req: Request) => Response | Promise<Response>) {
  const seen: Seen[] = [];
  const fetch = vi.fn(async (req: Request) => {
    seen.push({ method: req.method, url: req.url, headers: req.headers, credentials: req.credentials });
    return reply(req);
  });
  return { seen, fetch };
}

const json = (status: number, body: unknown, type = 'application/json', headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': type, ...headers } });

const problem = (
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) =>
  json(
    status,
    { type: `urn:rdesk:problem:${code}`, title: 'x', status, code, ...extra },
    'application/problem+json',
    headers,
  );

const me = {
  user: { id: '0192', username: 'a', email: null, is_platform_admin: false, must_change_password: false },
  org: { id: '0193', name: 'o' },
};

describe('createApiClient headers', () => {
  it('adds X-RDesk-Request to requests that are not GET', async () => {
    const { seen, fetch } = fakeServer(() => json(200, { mfa_required: true }));
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    await api.POST('/v1/auth/login', { body: { username: 'a', password: 'p' } });
    await api.DELETE('/v1/sessions/{id}', { params: { path: { id: 's1' } } });
    await api.PATCH('/v1/devices/{id}', { params: { path: { id: 'd1' } }, body: { name: 'n' } });
    expect(seen.map((s) => [s.method, s.headers.get('X-RDesk-Request')])).toEqual([
      ['POST', '1'],
      ['DELETE', '1'],
      ['PATCH', '1'],
    ]);
  });

  it('does not add the header to GET and sends same-origin credentials', async () => {
    const { seen, fetch } = fakeServer(() => json(200, me));
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    const data = await unwrap(api.GET('/v1/me'));
    expect(data.user.username).toBe('a');
    expect(seen[0]?.headers.has('X-RDesk-Request')).toBe(false);
    expect(seen[0]?.credentials).toBe('same-origin');
  });
});

describe('error parsing', () => {
  it('turns problem+json into ApiError with status, code and detail', async () => {
    const { fetch } = fakeServer(() => problem(403, 'origin_rejected', { detail: 'Origin not allowed.' }));
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    const err = await api.POST('/v1/auth/logout').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, code: 'origin_rejected', detail: 'Origin not allowed.' });
  });

  it('keeps extension members and Retry-After', async () => {
    const holder = { id: 's0', started_at: '2026-12-19T01:02:03Z', user_agent: 'Chrome' };
    const { fetch } = fakeServer(() => problem(409, 'session_active', { holder }, { 'Retry-After': '7' }));
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    const err = await api.POST('/v1/devices/{id}/sessions', { params: { path: { id: 'd' } } }).catch((e: unknown) => e);
    expect(isApiError(err, 'session_active')).toBe(true);
    expect((err as ApiError).problem?.holder).toEqual(holder);
    expect((err as ApiError).retryAfter).toBe(7);
    expect((err as ApiError).detail).toBeUndefined();
  });

  it('gives replies that are not problems a code from their status', async () => {
    const { fetch } = fakeServer(
      () => new Response('<html>Bad gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }),
    );
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    await expect(api.GET('/v1/me')).rejects.toMatchObject({ status: 502, code: 'http_502' });
  });

  it('tolerates a JSON content type with a broken body', async () => {
    const { fetch } = fakeServer(
      () => new Response('{', { status: 500, headers: { 'Content-Type': 'application/problem+json' } }),
    );
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    await expect(api.GET('/v1/me')).rejects.toMatchObject({ status: 500, code: 'http_500' });
  });

  it('reports network failures as status 0', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    const err = await api.GET('/v1/me').catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 0, code: 'network_error' });
    expect((err as ApiError).cause).toBeInstanceOf(TypeError);
  });
});

describe('unauthenticated event', () => {
  it('fires on 401 unauthenticated only', async () => {
    let next = problem(401, 'unauthenticated');
    const { fetch } = fakeServer(() => next);
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    const listener = vi.fn();
    const off = api.onUnauthenticated(listener);

    await api.GET('/v1/me').catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);

    next = problem(401, 'invalid_credentials');
    await api.POST('/v1/auth/login', { body: { username: 'a', password: 'bad' } }).catch(() => {});
    next = problem(403, 'forbidden');
    await api.GET('/v1/me').catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);

    off();
    next = problem(401, 'unauthenticated');
    await api.GET('/v1/me').catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('unwrap', () => {
  it('accepts 204 without a body', async () => {
    const { fetch } = fakeServer(() => new Response(null, { status: 204 }));
    const api = createApiClient({ baseUrl: 'http://localhost', fetch });
    await expect(unwrap(api.POST('/v1/auth/logout'))).resolves.toBeUndefined();
  });
});
