import type { Excursion, Product, Reading, Severity } from './types';

export interface ExcursionAnalysis {
  excursions: Excursion[];
  totalMinutes: number;
  /** Largest distance outside the labelled range, °C. */
  peakDeviationC: number;
  breachedAbsoluteLimit: boolean;
  severity: Severity;
}

type ProductLimits = Pick<Product, 'range' | 'absoluteLimits' | 'stabilityBudgetMinutes'>;

/** Share of the stability budget above which an excursion is "major". */
export const MAJOR_BUDGET_SHARE = 0.5;

const roundTo = (value: number, digits: number) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/**
 * Turns a raw logger trace into excursions and a severity.
 *
 * Each reading stands for one logging interval, so an excursion's duration is
 * the number of consecutive out-of-range readings times the interval. That
 * matches how logger vendors (and auditors) count time out of range.
 */
export function analyzeReadings(
  readings: readonly Reading[],
  limits: ProductLimits,
  intervalMinutes: number,
): ExcursionAnalysis {
  const { range, absoluteLimits } = limits;
  const excursions: Excursion[] = [];
  let current: Excursion | null = null;
  let peakDeviationC = 0;
  let breachedAbsoluteLimit = false;

  for (const reading of readings) {
    const { tempC } = reading;
    const direction = tempC > range.max ? 'high' : tempC < range.min ? 'low' : null;

    if (tempC > absoluteLimits.max || tempC < absoluteLimits.min) {
      breachedAbsoluteLimit = true;
    }

    if (direction === null) {
      current = null;
      continue;
    }

    const deviation = direction === 'high' ? tempC - range.max : range.min - tempC;
    peakDeviationC = Math.max(peakDeviationC, deviation);

    if (current && current.direction === direction) {
      current.endAt = reading.at;
      current.durationMinutes += intervalMinutes;
      const moreExtreme = direction === 'high' ? tempC > current.peakC : tempC < current.peakC;
      if (moreExtreme) current.peakC = tempC;
    } else {
      current = {
        startAt: reading.at,
        endAt: reading.at,
        durationMinutes: intervalMinutes,
        direction,
        peakC: tempC,
      };
      excursions.push(current);
    }
  }

  const totalMinutes = excursions.reduce((sum, e) => sum + e.durationMinutes, 0);

  return {
    excursions,
    totalMinutes,
    peakDeviationC: roundTo(peakDeviationC, 1),
    breachedAbsoluteLimit,
    severity: classifySeverity(totalMinutes, limits.stabilityBudgetMinutes, breachedAbsoluteLimit),
  };
}

export function classifySeverity(
  totalMinutes: number,
  budgetMinutes: number,
  breachedAbsoluteLimit: boolean,
): Severity {
  if (totalMinutes === 0 && !breachedAbsoluteLimit) return 'none';
  if (breachedAbsoluteLimit || totalMinutes > budgetMinutes) return 'critical';
  if (totalMinutes > budgetMinutes * MAJOR_BUDGET_SHARE) return 'major';
  return 'minor';
}

/** 0–1+, how much of the stability budget has been used. */
export function budgetUsage(excursionMinutes: number, budgetMinutes: number): number {
  if (budgetMinutes <= 0) return excursionMinutes > 0 ? Infinity : 0;
  return excursionMinutes / budgetMinutes;
}
