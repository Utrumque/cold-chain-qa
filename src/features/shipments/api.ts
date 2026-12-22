import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchShipment,
  fetchShipments,
  submitDisposition,
  toSummary,
} from '../../api/shipmentsApi';
import type { DispositionInput, ShipmentDetail, ShipmentSummary } from '../../domain/types';

/**
 * Server state lives in TanStack Query. Components never call the API
 * directly; they use these hooks, so caching, retries and cache updates after
 * a write are handled in one place.
 */

export const shipmentKeys = {
  all: ['shipments'] as const,
  list: () => [...shipmentKeys.all, 'list'] as const,
  detail: (id: string) => [...shipmentKeys.all, 'detail', id] as const,
};

export function useShipments() {
  return useQuery({
    queryKey: shipmentKeys.list(),
    queryFn: ({ signal }) => fetchShipments(signal),
  });
}

export function useShipment(id: string) {
  return useQuery({
    queryKey: shipmentKeys.detail(id),
    queryFn: ({ signal }) => fetchShipment(id, signal),
  });
}

/**
 * Records a QA disposition.
 *
 * Deliberately not optimistic: this is a regulated decision, so the UI only
 * shows it as done once the server has accepted it. On success both caches are
 * updated from the server's response, so the queue reflects the change
 * immediately without another round trip.
 */
export function useSubmitDisposition() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: DispositionInput) => submitDisposition(input),
    onSuccess: (updated) => {
      queryClient.setQueryData<ShipmentDetail>(shipmentKeys.detail(updated.id), updated);
      queryClient.setQueryData<ShipmentSummary[]>(shipmentKeys.list(), (list) =>
        list?.map((s) => (s.id === updated.id ? toSummary(updated) : s)),
      );
    },
  });
}
