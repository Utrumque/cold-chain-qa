import { budgetUsage } from './excursion';
import {
  REVIEW_STATUSES,
  SEVERITIES,
  type ReviewStatus,
  type Severity,
  type ShipmentSummary,
  type StorageClass,
} from './types';

/**
 * Everything that decides which shipments are listed and in what order.
 * It is kept in the URL so a reviewer can bookmark or share a view
 * ("all critical frozen shipments") and the back button works.
 */

export const SORT_KEYS = ['priority', 'id', 'eta', 'budget', 'peak'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = 'asc' | 'desc';

/** `open` = anything that still needs a QA decision. */
export type ReviewFilter = ReviewStatus | 'open' | 'all';
export type StorageFilter = StorageClass | 'all';

export interface ShipmentQuery {
  q: string;
  severities: Severity[];
  review: ReviewFilter;
  storage: StorageFilter;
  sort: SortKey;
  dir: SortDirection;
}

export const DEFAULT_QUERY: ShipmentQuery = {
  q: '',
  severities: [],
  review: 'open',
  storage: 'all',
  sort: 'priority',
  dir: 'desc',
};

const STORAGE_FILTERS = ['all', 'frozen', 'refrigerated', 'controlled_room'] as const;
const REVIEW_FILTERS = ['open', 'all', ...REVIEW_STATUSES] as const;

const OPEN_STATUSES: ReadonlySet<ReviewStatus> = new Set(['awaiting_review', 'quarantined']);

export function needsAction(status: ReviewStatus): boolean {
  return OPEN_STATUSES.has(status);
}

function oneOf<T extends string>(allowed: readonly T[], value: string | null, fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Reads a query from URL params, ignoring anything malformed. */
export function parseQuery(params: URLSearchParams): ShipmentQuery {
  const severities = (params.get('severity') ?? '')
    .split(',')
    .filter((s): s is Severity => (SEVERITIES as readonly string[]).includes(s));

  return {
    q: params.get('q') ?? DEFAULT_QUERY.q,
    severities: [...new Set(severities)],
    review: oneOf(REVIEW_FILTERS, params.get('review'), DEFAULT_QUERY.review),
    storage: oneOf(STORAGE_FILTERS, params.get('storage'), DEFAULT_QUERY.storage),
    sort: oneOf(SORT_KEYS, params.get('sort'), DEFAULT_QUERY.sort),
    dir: oneOf(['asc', 'desc'] as const, params.get('dir'), DEFAULT_QUERY.dir),
  };
}

/** Writes a query to URL params, leaving out defaults to keep URLs short. */
export function toSearchParams(query: ShipmentQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q.trim()) params.set('q', query.q);
  if (query.severities.length) params.set('severity', query.severities.join(','));
  if (query.review !== DEFAULT_QUERY.review) params.set('review', query.review);
  if (query.storage !== DEFAULT_QUERY.storage) params.set('storage', query.storage);
  if (query.sort !== DEFAULT_QUERY.sort || query.dir !== DEFAULT_QUERY.dir) {
    params.set('sort', query.sort);
    params.set('dir', query.dir);
  }
  return params;
}

/**
 * Search, severity and storage narrow the current view. The review filter is
 * not counted: it picks which queue you are looking at (open, released, …).
 */
export function hasActiveFilters(query: ShipmentQuery): boolean {
  return (
    query.q.trim() !== '' || query.severities.length > 0 || query.storage !== DEFAULT_QUERY.storage
  );
}

export const CLEARED_FILTERS: Pick<ShipmentQuery, 'q' | 'severities' | 'storage'> = {
  q: '',
  severities: [],
  storage: 'all',
};

function matchesText(shipment: ShipmentSummary, needle: string): boolean {
  if (!needle) return true;
  const haystack = [
    shipment.id,
    shipment.product.name,
    shipment.product.lot,
    shipment.origin,
    shipment.destination,
    shipment.carrier,
  ]
    .join(' ')
    .toLowerCase();
  return needle
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

function matchesReview(status: ReviewStatus, filter: ReviewFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'open') return needsAction(status);
  return status === filter;
}

const severityRank = (s: Severity) => SEVERITIES.indexOf(s);

type Comparator = (a: ShipmentSummary, b: ShipmentSummary) => number;

const usage = (s: ShipmentSummary) => budgetUsage(s.excursionMinutes, s.stabilityBudgetMinutes);

/** Every comparator sorts ascending; `dir` flips it. */
const COMPARATORS: Record<SortKey, Comparator> = {
  // Most severe first, then whichever burned most of its budget, then soonest ETA.
  priority: (a, b) =>
    severityRank(a.severity) - severityRank(b.severity) ||
    usage(a) - usage(b) ||
    Date.parse(b.etaAt) - Date.parse(a.etaAt),
  id: (a, b) => a.id.localeCompare(b.id),
  eta: (a, b) => Date.parse(a.etaAt) - Date.parse(b.etaAt),
  budget: (a, b) => usage(a) - usage(b),
  peak: (a, b) => a.peakDeviationC - b.peakDeviationC,
};

export function applyQuery(
  shipments: readonly ShipmentSummary[],
  query: ShipmentQuery,
): ShipmentSummary[] {
  const needle = query.q.trim();
  const severities = new Set(query.severities);
  const direction = query.dir === 'asc' ? 1 : -1;
  const compare = COMPARATORS[query.sort];

  return shipments
    .filter(
      (s) =>
        matchesText(s, needle) &&
        (severities.size === 0 || severities.has(s.severity)) &&
        matchesReview(s.reviewStatus, query.review) &&
        (query.storage === 'all' || s.product.storageClass === query.storage),
    )
    .sort((a, b) => direction * compare(a, b) || a.id.localeCompare(b.id));
}

export interface QueueStats {
  needsAction: number;
  criticalOpen: number;
  awaitingReview: number;
  quarantined: number;
  inTransitWithExcursion: number;
}

export function queueStats(shipments: readonly ShipmentSummary[]): QueueStats {
  const stats: QueueStats = {
    needsAction: 0,
    criticalOpen: 0,
    awaitingReview: 0,
    quarantined: 0,
    inTransitWithExcursion: 0,
  };
  for (const s of shipments) {
    const open = needsAction(s.reviewStatus);
    if (open) stats.needsAction++;
    if (open && s.severity === 'critical') stats.criticalOpen++;
    if (s.reviewStatus === 'awaiting_review') stats.awaitingReview++;
    if (s.reviewStatus === 'quarantined') stats.quarantined++;
    if (s.transitStatus === 'in_transit' && s.severity !== 'none') stats.inTransitWithExcursion++;
  }
  return stats;
}
