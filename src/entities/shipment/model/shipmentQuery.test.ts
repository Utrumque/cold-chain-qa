import { describe, expect, it } from 'vitest';
import { makeShipment } from '../testing/fixtures';
import {
  applyQuery,
  DEFAULT_QUERY,
  parseQuery,
  queueStats,
  toSearchParams,
  type ShipmentQuery,
} from './shipmentQuery';
import type { ShipmentSummary } from './types';

const ship = (id: string, patch: Partial<ShipmentSummary> = {}): ShipmentSummary => ({
  ...makeShipment({ id }),
  ...patch,
});

const shipments = [
  ship('CC-1', { severity: 'minor', excursionMinutes: 60, reviewStatus: 'awaiting_review' }),
  ship('CC-2', { severity: 'critical', excursionMinutes: 900, reviewStatus: 'awaiting_review', carrier: 'MedAir Cargo' }),
  ship('CC-3', { severity: 'major', excursionMinutes: 400, reviewStatus: 'quarantined' }),
  ship('CC-4', { severity: 'none', excursionMinutes: 0, reviewStatus: 'auto_cleared' }),
  ship('CC-5', { severity: 'major', excursionMinutes: 500, reviewStatus: 'released' }),
];

const ids = (query: Partial<ShipmentQuery>) =>
  applyQuery(shipments, { ...DEFAULT_QUERY, ...query }).map((s) => s.id);

describe('applyQuery', () => {
  it('shows open shipments, most urgent first, by default', () => {
    expect(ids({})).toEqual(['CC-2', 'CC-3', 'CC-1']);
  });

  it('flips the order with dir=asc', () => {
    expect(ids({ dir: 'asc' })).toEqual(['CC-1', 'CC-3', 'CC-2']);
  });

  it('filters by several severities at once', () => {
    expect(ids({ review: 'all', severities: ['major', 'critical'] })).toEqual(['CC-2', 'CC-5', 'CC-3']);
  });

  it('matches every search term, case-insensitively, across fields', () => {
    expect(ids({ review: 'all', q: 'medair cc-2' })).toEqual(['CC-2']);
    expect(ids({ review: 'all', q: 'medair cc-3' })).toEqual([]);
  });

  it('filters by an exact review status', () => {
    expect(ids({ review: 'released' })).toEqual(['CC-5']);
  });

  it('does not mutate its input', () => {
    const before = shipments.map((s) => s.id);
    applyQuery(shipments, { ...DEFAULT_QUERY, sort: 'id', dir: 'desc' });
    expect(shipments.map((s) => s.id)).toEqual(before);
  });
});

describe('URL round trip', () => {
  it('omits defaults to keep URLs short', () => {
    expect(toSearchParams(DEFAULT_QUERY).toString()).toBe('');
  });

  it('parses what it writes', () => {
    const query: ShipmentQuery = {
      q: 'insulin',
      severities: ['critical', 'major'],
      review: 'quarantined',
      storage: 'frozen',
      sort: 'eta',
      dir: 'asc',
    };
    expect(parseQuery(toSearchParams(query))).toEqual(query);
  });

  it('falls back to defaults for hand-edited or stale URLs', () => {
    const parsed = parseQuery(new URLSearchParams('severity=bogus,critical,critical&review=nope&sort=drop'));
    expect(parsed).toEqual({ ...DEFAULT_QUERY, severities: ['critical'] });
  });
});

describe('queueStats', () => {
  it('counts what still needs a decision', () => {
    expect(queueStats(shipments)).toMatchObject({
      needsAction: 3,
      criticalOpen: 1,
      awaitingReview: 2,
      quarantined: 1,
    });
  });
});
