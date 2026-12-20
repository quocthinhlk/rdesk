import type { Me } from '@rdesk/api-client';
import { useQuery } from '@tanstack/react-query';
import { devicesStore } from '../devices/store.ts';
import { api, isApiError } from '../lib/api.ts';
import { queryClient, queryKeys } from '../lib/query.ts';

/** GET /v1/me; null when not signed in (or only past the password step). */
async function fetchMe(): Promise<Me | null> {
  try {
    const { data } = await api.GET('/v1/me');
    return data ?? null;
  } catch (err) {
    if (isApiError(err) && err.status === 401) return null;
    throw err;
  }
}

export function useMe() {
  return useQuery({ queryKey: queryKeys.me, queryFn: fetchMe });
}

/** Forgets everything the signed-in user loaded. */
export function signedOut() {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== queryKeys.me[0] });
  queryClient.setQueryData(queryKeys.me, null);
  devicesStore.getState().reset();
}

// Any API call that finds the web session gone sends the user back to the login page.
api.onUnauthenticated(() => {
  if (queryClient.getQueryData(queryKeys.me)) signedOut();
});
