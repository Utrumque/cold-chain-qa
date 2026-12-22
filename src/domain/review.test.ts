import { describe, expect, it } from 'vitest';
import {
  decisionOptions,
  MIN_RELEASE_JUSTIFICATION_LENGTH,
  validateDisposition,
} from './review';

const allowed = (...args: Parameters<typeof decisionOptions>) =>
  decisionOptions(...args)
    .filter((o) => o.allowed)
    .map((o) => o.decision);

describe('decisionOptions', () => {
  it('offers every decision for a minor excursion awaiting review', () => {
    expect(allowed('awaiting_review', 'minor')).toEqual(['release', 'quarantine', 'reject']);
  });

  it('never allows releasing a critical shipment, and says why', () => {
    expect(allowed('awaiting_review', 'critical')).toEqual(['quarantine', 'reject']);
    const release = decisionOptions('awaiting_review', 'critical').find((o) => o.decision === 'release');
    expect(release?.reason).toMatch(/cannot be released/i);
  });

  it('requires quarantine to be closed out with release or reject', () => {
    expect(allowed('quarantined', 'major')).toEqual(['release', 'reject']);
  });

  it('allows nothing once a decision is final', () => {
    expect(allowed('released', 'minor')).toEqual([]);
    expect(allowed('rejected', 'critical')).toEqual([]);
  });
});

describe('validateDisposition', () => {
  const context = { status: 'awaiting_review', severity: 'minor' } as const;

  it('requires a decision and a note', () => {
    const errors = validateDisposition({ decision: null, note: '' }, context);
    expect(errors.map((e) => e.field)).toEqual(['decision', 'note']);
  });

  it('ignores surrounding whitespace when counting the note', () => {
    const errors = validateDisposition({ decision: 'quarantine', note: '   short   ' }, context);
    expect(errors).toEqual([{ field: 'note', message: expect.stringMatching(/at least 10/) }]);
  });

  it('asks for a longer justification to release a major excursion', () => {
    const note = 'Within stability data.'; // 22 characters
    expect(validateDisposition({ decision: 'release', note }, context)).toEqual([]);
    const errors = validateDisposition({ decision: 'release', note }, { ...context, severity: 'major' });
    expect(errors[0]?.message).toContain(String(MIN_RELEASE_JUSTIFICATION_LENGTH));
  });

  it('rejects a decision the rules do not allow', () => {
    const errors = validateDisposition(
      { decision: 'release', note: 'Looks fine to me, honestly.' },
      { status: 'awaiting_review', severity: 'critical' },
    );
    expect(errors).toEqual([{ field: 'decision', message: expect.stringMatching(/cannot be released/) }]);
  });
});
