/**
 * Domain model for cold-chain excursion review.
 *
 * A shipment carries a data logger that records the product temperature at a
 * fixed interval. Any reading outside the product's labelled storage range is
 * an "excursion". QA must review every shipment with an excursion and record a
 * disposition before the stock can be used.
 */

export type StorageClass = 'frozen' | 'refrigerated' | 'controlled_room';

export interface TemperatureRange {
  /** °C, inclusive */
  min: number;
  /** °C, inclusive */
  max: number;
}

export interface Product {
  name: string;
  lot: string;
  storageClass: StorageClass;
  /** Labelled storage range. Readings outside it are excursions. */
  range: TemperatureRange;
  /**
   * Limits from the stability data. Crossing them damages the product no
   * matter how short the excursion was (e.g. freezing a vaccine).
   */
  absoluteLimits: TemperatureRange;
  /** Cumulative minutes outside `range` that stability data allows. */
  stabilityBudgetMinutes: number;
}

export interface Reading {
  /** ISO timestamp */
  at: string;
  /** °C */
  tempC: number;
}

export type ExcursionDirection = 'high' | 'low';

export interface Excursion {
  startAt: string;
  endAt: string;
  durationMinutes: number;
  direction: ExcursionDirection;
  /** Most extreme reading during the excursion, °C. */
  peakC: number;
}

/** Ordered from least to most serious. */
export const SEVERITIES = ['none', 'minor', 'major', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

export type TransitStatus = 'in_transit' | 'delivered';

export const REVIEW_STATUSES = [
  'awaiting_review',
  'quarantined',
  'released',
  'rejected',
  'auto_cleared',
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** The decisions a reviewer can record. */
export type Decision = 'release' | 'quarantine' | 'reject';

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  note?: string;
}

export interface ShipmentSummary {
  id: string;
  product: Pick<Product, 'name' | 'lot' | 'storageClass'>;
  origin: string;
  destination: string;
  carrier: string;
  departedAt: string;
  etaAt: string;
  transitStatus: TransitStatus;
  severity: Severity;
  excursionMinutes: number;
  stabilityBudgetMinutes: number;
  /** Largest distance outside the labelled range, °C. 0 if none. */
  peakDeviationC: number;
  reviewStatus: ReviewStatus;
  updatedAt: string;
}

export interface ShipmentDetail extends ShipmentSummary {
  product: Product;
  loggerId: string;
  readingIntervalMinutes: number;
  readings: Reading[];
  excursions: Excursion[];
  auditLog: AuditEntry[];
}

export interface DispositionInput {
  shipmentId: string;
  decision: Decision;
  note: string;
}
