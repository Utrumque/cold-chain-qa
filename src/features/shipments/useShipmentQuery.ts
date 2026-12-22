import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import {
  CLEARED_FILTERS,
  parseQuery,
  toSearchParams,
  type ShipmentQuery,
} from '../../domain/shipmentQuery';

/**
 * The list's filter and sort state, stored in the URL.
 *
 * The URL is the single source of truth: no copy in React state that could
 * drift, and views survive reloads, can be shared, and work with Back.
 */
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
