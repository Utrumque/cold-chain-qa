import { useCallback, useDeferredValue, useMemo } from 'react';
import { errorMessage } from '@/shared/api';
import { Button, ErrorState, Skeleton, StatePanel } from '@/shared/ui';
import {
  applyQuery,
  hasActiveFilters,
  queueStats,
  REVIEW_STATUS_LABEL,
  type ShipmentQuery,
  type ShipmentSummary,
  type SortDirection,
  type SortKey,
  useShipments,
} from '@/entities/shipment';
import { FilterBar, QueueSummary, useShipmentQuery } from '@/features/filter-shipments';
import { ShipmentTable } from '@/widgets/shipment-table';
import styles from './ShipmentsPage.module.css';

export function ShipmentsPage() {
  const { data, isPending, isError, error, refetch, isRefetching, isFetching } = useShipments();
  const { query, update, clearFilters } = useShipmentQuery();

  const deferredQuery = useDeferredValue(query);
  const isStale = deferredQuery !== query;

  const visible = useMemo(() => (data ? applyQuery(data, deferredQuery) : []), [data, deferredQuery]);
  const stats = useMemo(() => queueStats(data ?? []), [data]);

  const onSort = useCallback((sort: SortKey, dir: SortDirection) => update({ sort, dir }), [update]);
  const onPreset = useCallback(
    (patch: Pick<ShipmentQuery, 'review' | 'severities'>) => update(patch),
    [update],
  );

  return (
    <>
      <title>Excursion review queue · Cold-Chain QA</title>
      <div className={styles.header}>
        <div>
          <h1>Excursion review queue</h1>
          <p className={styles.lead}>
            Shipments whose logger recorded temperatures outside the labelled range. Most urgent first.
          </p>
        </div>
        {isFetching && !isPending && (
          <span className={styles.refreshing} role="status">
            Updating…
          </span>
        )}
      </div>

      {isPending ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState
          title="Could not load shipments"
          message={errorMessage(error)}
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      ) : (
        <div className={styles.stack}>
          <QueueSummary stats={stats} total={data.length} query={query} onSelect={onPreset} />
          <FilterBar query={query} onChange={update} onClear={clearFilters} />

          <section aria-labelledby="results-heading" className={styles.results}>
            <div className={styles.resultsHeader}>
              <h2 id="results-heading" className={styles.resultsTitle}>
                Shipments
              </h2>
              <p role="status" className={styles.count}>
                Showing {visible.length} of {data.length} shipments
              </p>
            </div>
            <div className={isStale ? styles.stale : undefined}>
              {visible.length > 0 ? (
                <ShipmentTable shipments={visible} query={query} onSort={onSort} />
              ) : (
                <EmptyResults
                  total={data}
                  query={deferredQuery}
                  onClearFilters={clearFilters}
                  onShowAll={() => update({ review: 'all' })}
                />
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}

interface EmptyResultsProps {
  total: ShipmentSummary[];
  query: ShipmentQuery;
  onClearFilters: () => void;
  onShowAll: () => void;
}

function EmptyResults({ total, query, onClearFilters, onShowAll }: EmptyResultsProps) {
  if (total.length === 0) {
    return (
      <StatePanel title="No shipments yet" headingLevel={3}>
        <p>Shipments appear here once their data logger has uploaded readings.</p>
      </StatePanel>
    );
  }

  if (hasActiveFilters(query)) {
    return (
      <StatePanel
        title="No shipments match these filters"
        headingLevel={3}
        action={
          <Button variant="primary" onClick={onClearFilters}>
            Clear filters
          </Button>
        }
      >
        <p>Try a shorter search or fewer severity levels.</p>
      </StatePanel>
    );
  }

  if (query.review === 'open') {
    return (
      <StatePanel
        title="All caught up"
        headingLevel={3}
        action={<Button onClick={onShowAll}>Show all shipments</Button>}
      >
        <p>No shipment is waiting for a QA decision.</p>
      </StatePanel>
    );
  }

  return (
    <StatePanel
      title="Nothing here"
      headingLevel={3}
      action={<Button onClick={onShowAll}>Show all shipments</Button>}
    >
      <p>
        No shipments are{' '}
        {query.review === 'all' ? 'listed' : `“${REVIEW_STATUS_LABEL[query.review].toLowerCase()}”`}.
      </p>
    </StatePanel>
  );
}

function LoadingState() {
  return (
    <div className={styles.stack} aria-busy="true">
      <p role="status" className="visually-hidden">
        Loading shipments…
      </p>
      <div className={styles.skeletonCards}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.skeletonCard}>
            <Skeleton width="40%" height="28px" />
            <Skeleton width="70%" />
          </div>
        ))}
      </div>
      <div className={styles.skeletonTable}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={styles.skeletonRow}>
            <Skeleton width="80px" />
            <Skeleton width="220px" />
            <Skeleton width="90px" />
            <Skeleton width="120px" />
            <Skeleton width="100px" />
          </div>
        ))}
      </div>
    </div>
  );
}
