import { memo } from 'react';
import type { QueueStats, ReviewFilter, ShipmentQuery } from '../../../domain/shipmentQuery';
import type { Severity } from '../../../domain/types';
import styles from './QueueSummary.module.css';

interface Preset {
  id: string;
  label: string;
  value: (stats: QueueStats, total: number) => number;
  hint: (stats: QueueStats) => string;
  review: ReviewFilter;
  severities: Severity[];
  emphasis?: boolean;
}

const PRESETS: Preset[] = [
  {
    id: 'open',
    label: 'Need a decision',
    value: (s) => s.needsAction,
    hint: (s) => `${s.awaitingReview} awaiting review, ${s.quarantined} quarantined`,
    review: 'open',
    severities: [],
  },
  {
    id: 'critical',
    label: 'Critical, still open',
    value: (s) => s.criticalOpen,
    hint: () => 'Over budget or limit crossed',
    review: 'open',
    severities: ['critical'],
    emphasis: true,
  },
  {
    id: 'quarantined',
    label: 'In quarantine',
    value: (s) => s.quarantined,
    hint: () => 'Held while QA investigates',
    review: 'quarantined',
    severities: [],
  },
  {
    id: 'all',
    label: 'All shipments',
    value: (_, total) => total,
    hint: (s) => `${s.inTransitWithExcursion} in transit with an excursion`,
    review: 'all',
    severities: [],
  },
];

interface QueueSummaryProps {
  stats: QueueStats;
  total: number;
  query: ShipmentQuery;
  onSelect: (patch: Pick<ShipmentQuery, 'review' | 'severities'>) => void;
}

const sameSeverities = (a: Severity[], b: Severity[]) =>
  a.length === b.length && a.every((s) => b.includes(s));

/** Headline numbers for the queue. Each card doubles as a one-click filter. */
export const QueueSummary = memo(function QueueSummary({ stats, total, query, onSelect }: QueueSummaryProps) {
  return (
    <section aria-label="Queue summary">
      <ul className={styles.grid}>
        {PRESETS.map((preset) => {
          const active = query.review === preset.review && sameSeverities(query.severities, preset.severities);
          const value = preset.value(stats, total);
          return (
            <li key={preset.id}>
              <button
                type="button"
                className={[styles.card, active && styles.active, preset.emphasis && value > 0 && styles.emphasis]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={active}
                onClick={() => onSelect({ review: preset.review, severities: preset.severities })}
              >
                <span className={styles.value}>{value}</span>
                <span className={styles.label}>{preset.label}</span>
                <span className={styles.hint}>{preset.hint(stats)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
});
