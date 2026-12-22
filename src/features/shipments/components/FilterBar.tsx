import { memo, useId } from 'react';
import { Button } from '../../../components/ui/Button';
import { REVIEW_STATUS_LABEL, SEVERITY_LABEL, STORAGE_LABEL } from '../../../domain/labels';
import {
  hasActiveFilters,
  type ReviewFilter,
  type ShipmentQuery,
  type StorageFilter,
} from '../../../domain/shipmentQuery';
import { REVIEW_STATUSES, type Severity, type StorageClass } from '../../../domain/types';
import styles from './FilterBar.module.css';

const SEVERITY_OPTIONS: Severity[] = ['critical', 'major', 'minor', 'none'];
const STORAGE_OPTIONS: StorageClass[] = ['refrigerated', 'frozen', 'controlled_room'];

interface FilterBarProps {
  query: ShipmentQuery;
  onChange: (patch: Partial<ShipmentQuery>, options?: { replace?: boolean }) => void;
  onClear: () => void;
}

export const FilterBar = memo(function FilterBar({ query, onChange, onClear }: FilterBarProps) {
  const id = useId();

  const toggleSeverity = (severity: Severity) => {
    const next = query.severities.includes(severity)
      ? query.severities.filter((s) => s !== severity)
      : [...query.severities, severity];
    onChange({ severities: next });
  };

  return (
    <search className={styles.bar} aria-label="Filter shipments">
      <div className={styles.field}>
        <label htmlFor={`${id}-q`}>Search</label>
        <input
          id={`${id}-q`}
          type="search"
          className={styles.input}
          placeholder="Shipment, product, lot, site or carrier"
          value={query.q}
          // Typing replaces the history entry so Back doesn't step through every keystroke.
          onChange={(e) => onChange({ q: e.target.value }, { replace: true })}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      <fieldset className={styles.severity}>
        <legend>Severity</legend>
        <div className={styles.chips}>
          {SEVERITY_OPTIONS.map((severity) => (
            <label key={severity} className={styles.chip}>
              <input
                type="checkbox"
                checked={query.severities.includes(severity)}
                onChange={() => toggleSeverity(severity)}
              />
              <span>{SEVERITY_LABEL[severity]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor={`${id}-review`}>Review status</label>
        <select
          id={`${id}-review`}
          className={styles.input}
          value={query.review}
          onChange={(e) => onChange({ review: e.target.value as ReviewFilter })}
        >
          <option value="open">Needs a decision</option>
          <option value="all">Any status</option>
          {REVIEW_STATUSES.map((status) => (
            <option key={status} value={status}>
              {REVIEW_STATUS_LABEL[status]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-storage`}>Storage</label>
        <select
          id={`${id}-storage`}
          className={styles.input}
          value={query.storage}
          onChange={(e) => onChange({ storage: e.target.value as StorageFilter })}
        >
          <option value="all">All storage conditions</option>
          {STORAGE_OPTIONS.map((storage) => (
            <option key={storage} value={storage}>
              {STORAGE_LABEL[storage]}
            </option>
          ))}
        </select>
      </div>

      {hasActiveFilters(query) && (
        <Button variant="ghost" className={styles.clear} onClick={onClear}>
          Clear filters
        </Button>
      )}
    </search>
  );
});
