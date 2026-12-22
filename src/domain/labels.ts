import type { Decision, ReviewStatus, Severity, StorageClass, TransitStatus } from './types';

/** Human-readable labels, kept in one place so wording stays consistent. */

export const SEVERITY_LABEL: Record<Severity, string> = {
  none: 'No excursion',
  minor: 'Minor',
  major: 'Major',
  critical: 'Critical',
};

export const SEVERITY_DESCRIPTION: Record<Severity, string> = {
  none: 'All readings stayed within the labelled range.',
  minor: 'Used up to half of the stability budget.',
  major: 'Used more than half of the stability budget.',
  critical: 'Exceeded the stability budget or crossed an absolute limit.',
};

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  awaiting_review: 'Awaiting review',
  quarantined: 'Quarantined',
  released: 'Released',
  rejected: 'Rejected',
  auto_cleared: 'Auto-cleared',
};

export const STORAGE_LABEL: Record<StorageClass, string> = {
  frozen: 'Frozen (−25 to −15 °C)',
  refrigerated: 'Refrigerated (2 to 8 °C)',
  controlled_room: 'Room temp. (15 to 25 °C)',
};

export const STORAGE_SHORT_LABEL: Record<StorageClass, string> = {
  frozen: 'Frozen',
  refrigerated: '2–8 °C',
  controlled_room: '15–25 °C',
};

export const TRANSIT_LABEL: Record<TransitStatus, string> = {
  in_transit: 'In transit',
  delivered: 'Delivered',
};

export const DECISION_LABEL: Record<Decision, string> = {
  release: 'Release',
  quarantine: 'Quarantine',
  reject: 'Reject',
};

export const DECISION_HINT: Record<Decision, string> = {
  release: 'Stock is fit for use and can be distributed.',
  quarantine: 'Hold the stock while you investigate (e.g. ask the manufacturer).',
  reject: 'Stock must be destroyed. This cannot be undone.',
};
