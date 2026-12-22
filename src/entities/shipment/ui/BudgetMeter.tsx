import { budgetUsage, MAJOR_BUDGET_SHARE } from '../model/excursion';
import { formatDuration, formatPercent } from '@/shared/lib';
import styles from './BudgetMeter.module.css';

interface BudgetMeterProps {
  usedMinutes: number;
  budgetMinutes: number;
  compact?: boolean;
}

export function BudgetMeter({ usedMinutes, budgetMinutes, compact = false }: BudgetMeterProps) {
  const ratio = budgetUsage(usedMinutes, budgetMinutes);
  const level = ratio > 1 ? 'over' : ratio > MAJOR_BUDGET_SHARE ? 'high' : 'low';
  const fill = Math.min(1, ratio) * 100;

  return (
    <div className={styles.meter}>
      <div className={styles.track} aria-hidden="true">
        <div className={`${styles.fill} ${styles[level]}`} style={{ width: `${fill}%` }} />
      </div>
      <span className={styles.text}>
        {compact ? (
          <>
            {formatDuration(usedMinutes)}
            <span className={styles.muted}> · {formatPercent(ratio)}</span>
          </>
        ) : (
          <>
            {formatDuration(usedMinutes)} of {formatDuration(budgetMinutes)} allowed (
            {formatPercent(ratio)})
          </>
        )}
      </span>
    </div>
  );
}
