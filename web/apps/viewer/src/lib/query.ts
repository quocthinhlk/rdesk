import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './api.ts';

// Realtime state arrives over the viewer WebSocket (P11): queries load once and are refetched
// explicitly after a reconnect, never on a timer or on window focus.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Number.POSITIVE_INFINITY,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: (count, err) => !isApiError(err) || (err.status >= 500 && count < 2),
    },
    mutations: { retry: false },
  },
});

export const queryKeys = {
  me: ['me'] as const,
  devices: ['devices'] as const,
  device: (id: string) => ['devices', id] as const,
  session: (id: string) => ['sessions', id] as const,
  tokens: ['tokens'] as const,
  adminUsers: ['admin', 'users'] as const,
  news: ['news'] as const,
};
