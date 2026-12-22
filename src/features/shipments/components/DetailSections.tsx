import type { ReactNode } from 'react';
import { STORAGE_LABEL, TRANSIT_LABEL } from '../../../domain/labels';
import type { AuditEntry, Excursion, ShipmentDetail } from '../../../domain/types';
import { formatDateTime, formatDuration, formatTemp } from '../../../lib/format';
import { BudgetMeter } from './BudgetMeter';
import styles from './DetailSections.module.css';

export function ShipmentFacts({ shipment }: { shipment: ShipmentDetail }) {
  const { product } = shipment;
  const facts: [string, ReactNode][] = [
    ['Product', product.name],
    ['Lot', <span className="mono">{product.lot}</span>],
    ['Storage', STORAGE_LABEL[product.storageClass]],
    ['Absolute limits', `${formatTemp(product.absoluteLimits.min)} to ${formatTemp(product.absoluteLimits.max)}`],
    ['Stability budget', <BudgetMeter usedMinutes={shipment.excursionMinutes} budgetMinutes={shipment.stabilityBudgetMinutes} />],
    ['Lane', `${shipment.origin} → ${shipment.destination}`],
    ['Carrier', shipment.carrier],
    ['Logger', <span className="mono">{shipment.loggerId}</span>],
    ['Departed', formatDateTime(shipment.departedAt)],
    [shipment.transitStatus === 'delivered' ? 'Delivered' : 'ETA', formatDateTime(shipment.etaAt)],
    ['Transit', TRANSIT_LABEL[shipment.transitStatus]],
  ];

  return (
    <dl className={styles.facts}>
      {facts.map(([term, value]) => (
        <div key={term} className={styles.fact}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ExcursionTable({ excursions }: { excursions: Excursion[] }) {
  if (excursions.length === 0) {
    return <p className={styles.muted}>No readings outside the labelled range.</p>;
  }
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Started</th>
            <th scope="col">Ended</th>
            <th scope="col">Duration</th>
            <th scope="col">Direction</th>
            <th scope="col">Peak</th>
          </tr>
        </thead>
        <tbody>
          {excursions.map((e, i) => (
            <tr key={e.startAt}>
              <td>{i + 1}</td>
              <td>{formatDateTime(e.startAt)}</td>
              <td>{formatDateTime(e.endAt)}</td>
              <td>{formatDuration(e.durationMinutes)}</td>
              <td>{e.direction === 'high' ? '▲ Too warm' : '▼ Too cold'}</td>
              <td>{formatTemp(e.peakC)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AuditTrail({ entries }: { entries: AuditEntry[] }) {
  return (
    <ol className={styles.timeline}>
      {[...entries].reverse().map((entry) => (
        <li key={entry.id} className={styles.event}>
          <p className={styles.eventTitle}>
            <strong>{entry.action}</strong> · {entry.actor}
          </p>
          <time dateTime={entry.at} className={styles.muted}>
            {formatDateTime(entry.at)}
          </time>
          {entry.note && <p className={styles.eventNote}>{entry.note}</p>}
        </li>
      ))}
    </ol>
  );
}
