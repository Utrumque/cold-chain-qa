import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  shipmentKeys,
  submitDisposition,
  toSummary,
  type DispositionInput,
  type ShipmentDetail,
  type ShipmentSummary,
} from '@/entities/shipment';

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
