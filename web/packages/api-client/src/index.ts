// Typed REST client for the RDesk API. `schema.d.ts` is generated from api/openapi.yaml by `task gen`.
import createClient, { type Middleware } from 'openapi-fetch';
import type { components, paths } from './schema.d.ts';

export type { components, paths };
export type Problem = components['schemas']['Problem'];

// Every request that is not a GET must carry this header (CLAUDE.md §7.8).
const csrfHeader: Middleware = {
  onRequest({ request }) {
    if (request.method !== 'GET' && request.method !== 'HEAD') request.headers.set('X-RDesk-Request', '1');
    return request;
  },
};

/** Creates a client for the API served from `baseUrl` (the page's own origin by default). */
export function createApiClient(baseUrl = '') {
  const client = createClient<paths>({ baseUrl, credentials: 'same-origin' });
  client.use(csrfHeader);
  return client;
}
