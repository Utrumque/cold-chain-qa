import { describe, expect, it } from 'vitest';
import { fridgeProduct, readingsFrom } from '../test/fixtures';
import { analyzeReadings, budgetUsage, classifySeverity } from './excursion';

const analyze = (temps: number[], product = fridgeProduct) =>
  analyzeReadings(readingsFrom(temps), product, 15);

describe('analyzeReadings', () => {
  it('reports nothing when every reading is inside the range (limits inclusive)', () => {
    const result = analyze([2, 5, 8, 8, 2]);
    expect(result.excursions).toEqual([]);
    expect(result.totalMinutes).toBe(0);
    expect(result.severity).toBe('none');
  });

  it('groups consecutive out-of-range readings into one excursion', () => {
    const result = analyze([5, 9, 10.4, 9, 5]);
    expect(result.excursions).toHaveLength(1);
    expect(result.excursions[0]).toMatchObject({ direction: 'high', durationMinutes: 45, peakC: 10.4 });
    expect(result.peakDeviationC).toBe(2.4);
  });

  it('splits excursions on a return to range and on a change of direction', () => {
    const result = analyze([9, 5, 9, 1.5, 1]);
    expect(result.excursions.map((e) => [e.direction, e.durationMinutes])).toEqual([
      ['high', 15],
      ['high', 15],
      ['low', 30],
    ]);
    expect(result.totalMinutes).toBe(60);
  });

  it('is critical when an absolute limit is crossed, however brief', () => {
    const result = analyze([5, 5, -0.5, 5]);
    expect(result.breachedAbsoluteLimit).toBe(true);
    expect(result.totalMinutes).toBe(15);
    expect(result.severity).toBe('critical');
  });
});

describe('classifySeverity', () => {
  it.each([
    [0, false, 'none'],
    [1, false, 'minor'],
    [300, false, 'minor'], // exactly half the budget
    [301, false, 'major'],
    [600, false, 'major'], // exactly the budget
    [601, false, 'critical'],
    [0, true, 'critical'],
  ] as const)('%i min out of a 600 min budget, breach=%s → %s', (minutes, breach, expected) => {
    expect(classifySeverity(minutes, 600, breach)).toBe(expected);
  });
});

describe('budgetUsage', () => {
  it('handles a zero budget without dividing by zero', () => {
    expect(budgetUsage(0, 0)).toBe(0);
    expect(budgetUsage(15, 0)).toBe(Infinity);
  });
});
