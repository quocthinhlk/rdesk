// Typed REST client for the RDesk API. `schema.d.ts` is generated from api/openapi.yaml by `task gen`.
import createClient, { type Middleware } from 'openapi-fetch';
import type { components, paths } from './schema.d.ts';

export type { components, paths };
export type Schemas = components['schemas'];
export type Problem = Schemas['Problem'];
export type Me = Schemas['Me'];
export type Device = Schemas['Device'];
export type NewsItem = Schemas['NewsItem'];
export type NewsList = Schemas['NewsList'];
export type ActiveSession = Schemas['ActiveSession'];
export type SessionGrant = Schemas['SessionGrant'];
export type Session = Schemas['Session'];
export type AccessToken = Schemas['AccessToken'];
export type TokenDuration = Schemas['TokenDuration'];
export type AdminUser = Schemas['AdminUser'];
export type TotpSetup = Schemas['TotpSetup'];

/** Header that every request other than GET must carry (CLAUDE.md §7.8). */
export const csrfHeader = 'X-RDesk-Request';

/**
 * A failed API call. `code` is the stable `code` of the RFC 9457 problem; clients branch on it,
 * never on `detail`. Calls that never reached the server have status 0 and code `network_error`;
 * replies that are not problem documents get code `http_<status>`.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;
  readonly detail: string | undefined;
  /** The whole problem document, for extension members such as `holder`. */
  readonly problem: Record<string, unknown> | undefined;
  /** Seconds from `Retry-After`, when the server sent it. */
  readonly retryAfter: number | undefined;

  constructor(
    status: number,
    code: string,
    detail?: string,
    problem?: Record<string, unknown>,
    retryAfter?: number,
    options?: ErrorOptions,
  ) {
    super(detail ? `${code}: ${detail}` : code, options);
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.problem = problem;
    this.retryAfter = retryAfter;
  }
}

export function isApiError(err: unknown, code?: string): err is ApiError {
  return err instanceof ApiError && (code === undefined || err.code === code);
}

function retryAfterOf(response: Response): number | undefined {
  const raw = response.headers.get('Retry-After');
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Builds an ApiError from a response that is not 2xx. Never throws. */
export async function apiErrorFrom(response: Response): Promise<ApiError> {
  const retryAfter = retryAfterOf(response);
  const type = response.headers.get('Content-Type') ?? '';
  if (/^application\/(problem\+)?json\b/.test(type)) {
    try {
      const body: unknown = await response.clone().json();
      if (body && typeof body === 'object' && typeof (body as { code?: unknown }).code === 'string') {
        const p = body as Record<string, unknown>;
        const detail = typeof p.detail === 'string' ? p.detail : undefined;
        return new ApiError(response.status, p.code as string, detail, p, retryAfter);
      }
    } catch {
      // Not JSON after all: fall through to the generic error.
    }
  }
  return new ApiError(response.status, `http_${response.status}`, undefined, undefined, retryAfter);
}

// The contract lists the CSRF header as a required parameter; the middleware below always adds it,
// so callers never pass it. These types make it optional in every operation.
type CsrfFree<Params> = Params extends { header: infer H }
  ? Omit<Params, 'header'> & { header?: Omit<H, typeof csrfHeader> & { [csrfHeader]?: '1' } }
  : Params;
type CsrfFreeOperation<Op> = Op extends { parameters: infer Params }
  ? Omit<Op, 'parameters'> & { parameters: CsrfFree<Params> }
  : Op;
/** `paths` with the CSRF header made optional. */
export type ClientPaths = {
  [P in keyof paths]: { [M in keyof paths[P]]: CsrfFreeOperation<paths[P][M]> };
};

type Listener = () => void;

export type ApiClientOptions = {
  /** Origin of the API; the page's own origin by default (the SPA is served next to the API). */
  baseUrl?: string;
  /** Replaces the global fetch, for tests. */
  fetch?: (input: Request) => Promise<Response>;
};

/**
 * Creates the REST client. Every non-2xx reply is thrown as ApiError, so `data` of a resolved
 * call is always the success body. A 401 with code `unauthenticated` (the web session is gone)
 * is also announced to `onUnauthenticated` listeners; a wrong password (`invalid_credentials`) is not.
 */
export function createApiClient(options: ApiClientOptions = {}) {
  const listeners = new Set<Listener>();
  const client = createClient<ClientPaths>({
    baseUrl: options.baseUrl ?? '',
    credentials: 'same-origin',
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  const middleware: Middleware = {
    onRequest({ request }) {
      if (request.method !== 'GET' && request.method !== 'HEAD') request.headers.set(csrfHeader, '1');
      return request;
    },
    async onResponse({ response }) {
      if (response.ok) return undefined;
      const err = await apiErrorFrom(response);
      if (err.status === 401 && err.code === 'unauthenticated') {
        for (const l of [...listeners]) l();
      }
      throw err;
    },
    onError({ error }) {
      if (error instanceof ApiError) return error;
      return new ApiError(0, 'network_error', undefined, undefined, undefined, { cause: error });
    },
  };
  client.use(middleware);

  return Object.assign(client, {
    /** Called whenever the server says the web session is missing or expired. Returns an unsubscribe function. */
    onUnauthenticated(listener: Listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** Returns `data` of a resolved call. Errors were already thrown as ApiError by the client. */
export async function unwrap<T>(call: Promise<{ data?: T; response: Response }>): Promise<T> {
  const { data, response } = await call;
  if (data === undefined && response.status !== 204) {
    throw new ApiError(response.status, 'empty_response');
  }
  return data as T;
}
