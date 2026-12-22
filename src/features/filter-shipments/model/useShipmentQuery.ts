import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import {
  CLEARED_FILTERS,
  parseQuery,
  toSearchParams,
  type ShipmentQuery,
} from '@/entities/shipment';

export function useShipmentQuery() {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseQuery(params), [params]);

  const update = useCallback(
    (patch: Partial<ShipmentQuery>, options: { replace?: boolean } = {}) => {
      setParams((current) => toSearchParams({ ...parseQuery(current), ...patch }), {
        replace: options.replace ?? false,
      });
    },
    [setParams],
  );

  const clearFilters = useCallback(() => update(CLEARED_FILTERS), [update]);

  return { query, update, clearFilters };
}
