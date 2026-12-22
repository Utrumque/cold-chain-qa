import { memo, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { STORAGE_SHORT_LABEL } from '../../../domain/labels';
import type { ShipmentQuery, SortDirection, SortKey } from '../../../domain/shipmentQuery';
import type { ShipmentSummary } from '../../../domain/types';
import { formatDateTime, formatDeviation } from '../../../lib/format';
import { BudgetMeter } from './BudgetMeter';
import { ReviewStatusBadge, SeverityBadge } from './StatusBadges';
import styles from './ShipmentTable.module.css';

/** Sorting by risk-type columns starts with the worst; by id/date, ascending. */
const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = {
  priority: 'desc',
  budget: 'desc',
  peak: 'desc',
  id: 'asc',
  eta: 'asc',
};

interface SortHeaderProps {
  label: string;
  sortKey: SortKey;
  query: Pick<ShipmentQuery, 'sort' | 'dir'>;
  onSort: (sort: SortKey, dir: SortDirection) => void;
}

function SortHeader({ label, sortKey, query, onSort }: SortHeaderProps) {
  const active = query.sort === sortKey;
  const ariaSort = active ? (query.dir === 'asc' ? 'ascending' : 'descending') : 'none';
  const nextDir = active ? (query.dir === 'asc' ? 'desc' : 'asc') : DEFAULT_DIRECTION[sortKey];

  return (
    <th scope="col" aria-sort={ariaSort}>
      <button type="button" className={styles.sortButton} onClick={() => onSort(sortKey, nextDir)}>
        {label}
        <span className={styles.sortIcon} aria-hidden="true">
          {active ? (query.dir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  );
}

interface ShipmentTableProps {
  shipments: ShipmentSummary[];
  query: Pick<ShipmentQuery, 'sort' | 'dir'>;
  onSort: (sort: SortKey, dir: SortDirection) => void;
}

export const ShipmentTable = memo(function ShipmentTable({ shipments, query, onSort }: ShipmentTableProps) {
  const navigate = useNavigate();
  const location = useLocation();
  // Passed to the detail page so "Back to queue" restores these filters.
  const linkState = { fromSearch: location.search };

  // The whole row is a mouse target; keyboard and screen-reader users get the
  // real link in the first cell, so there is exactly one tab stop per row.
  const openRow = (event: MouseEvent<HTMLTableRowElement>, id: string) => {
    if ((event.target as HTMLElement).closest('a, button')) return;
    if (window.getSelection()?.toString()) return; // let people copy text
    navigate(`/shipments/${id}`, { state: linkState });
  };

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <caption className="visually-hidden">
          Shipments. Column headers with buttons can be used to sort.
        </caption>
        <thead>
          <tr>
            <SortHeader label="Shipment" sortKey="id" query={query} onSort={onSort} />
            <th scope="col">Product</th>
            <th scope="col" className={styles.lane}>
              Lane
            </th>
            <SortHeader label="Severity" sortKey="priority" query={query} onSort={onSort} />
            <SortHeader label="Time out of range" sortKey="budget" query={query} onSort={onSort} />
            <SortHeader label="Peak" sortKey="peak" query={query} onSort={onSort} />
            <th scope="col">Review</th>
            <SortHeader label="Arrival" sortKey="eta" query={query} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {shipments.map((s) => (
            <tr key={s.id} className={styles.row} onClick={(e) => openRow(e, s.id)}>
              <th scope="row" data-label="Shipment" className={styles.idCell}>
                <Link to={`/shipments/${s.id}`} state={linkState} className={`${styles.idLink} mono`}>
                  {s.id}
                </Link>
                <span className={styles.sub}>{s.carrier}</span>
              </th>
              <td data-label="Product">
                <span className={styles.product}>{s.product.name}</span>
                <span className={styles.sub}>
                  Lot <span className="mono">{s.product.lot}</span> · {STORAGE_SHORT_LABEL[s.product.storageClass]}
                </span>
              </td>
              <td data-label="Lane" className={styles.lane}>
                {s.origin}
                <span className={styles.sub}>→ {s.destination}</span>
              </td>
              <td data-label="Severity">
                <SeverityBadge severity={s.severity} />
              </td>
              <td data-label="Time out of range">
                <BudgetMeter usedMinutes={s.excursionMinutes} budgetMinutes={s.stabilityBudgetMinutes} compact />
              </td>
              <td data-label="Peak" className={styles.num}>
                {s.peakDeviationC > 0 ? (
                  <>
                    {formatDeviation(s.peakDeviationC)}
                    <span className={styles.sub}>beyond range</span>
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td data-label="Review">
                <ReviewStatusBadge status={s.reviewStatus} />
              </td>
              <td data-label="Arrival" className={styles.nowrap}>
                {s.transitStatus === 'delivered' ? 'Delivered' : 'ETA'}
                <span className={styles.sub}>{formatDateTime(s.etaAt)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
