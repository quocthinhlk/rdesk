import { ApiError, createApiClient, isApiError } from '@rdesk/api-client';
import { t } from '../strings/index.ts';

/** The one REST client of the app (same origin, cookie session). */
export const api = createApiClient();

/** A message for an error that has no more specific text. */
export function errorMessage(err: unknown): string {
  if (isApiError(err, 'network_error')) return t.common.networkError;
  if (isApiError(err, 'rate_limited')) return t.common.rateLimited((err as ApiError).retryAfter);
  return t.common.unexpectedError;
}

export { ApiError, isApiError };
