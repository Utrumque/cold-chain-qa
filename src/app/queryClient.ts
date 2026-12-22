import { QueryClient } from '@tanstack/react-query';
import { isRetryable } from '../api/errors';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Logger data changes slowly; 30 s avoids refetching on every navigation.
        staleTime: 30_000,
        // Retry transient failures twice; never retry a 404.
        retry: (failureCount, error) => isRetryable(error) && failureCount < 2,
      },
    },
  });
}
