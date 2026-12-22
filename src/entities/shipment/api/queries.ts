import { useQuery } from '@tanstack/react-query';
import { fetchShipment, fetchShipments } from './shipmentsApi';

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
