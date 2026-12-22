export type StorageClass = 'frozen' | 'refrigerated' | 'controlled_room';

export interface TemperatureRange {
  min: number;
  max: number;
}

export interface Product {
  name: string;
  lot: string;
  storageClass: StorageClass;
  range: TemperatureRange;
  absoluteLimits: TemperatureRange;
  stabilityBudgetMinutes: number;
}

export interface Reading {
  at: string;
  tempC: number;
}

export type ExcursionDirection = 'high' | 'low';

export interface Excursion {
  startAt: string;
  endAt: string;
  durationMinutes: number;
  direction: ExcursionDirection;
  peakC: number;
}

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
