import { Badge, type Tone } from '@/shared/ui';
import {
  REVIEW_STATUS_LABEL,
  SEVERITY_DESCRIPTION,
  SEVERITY_LABEL,
} from '../model/labels';
import type { ReviewStatus, Severity } from '../model/types';

const SEVERITY_TONE: Record<Severity, Tone> = {
  none: 'ok',
  minor: 'info',
  major: 'warn',
  critical: 'critical',
};

const REVIEW_TONE: Record<ReviewStatus, Tone> = {
  awaiting_review: 'info',
  quarantined: 'warn',
  released: 'ok',
  rejected: 'danger',
  auto_cleared: 'neutral',
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge tone={SEVERITY_TONE[severity]} title={SEVERITY_DESCRIPTION[severity]}>
      {SEVERITY_LABEL[severity]}
    </Badge>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return <Badge tone={REVIEW_TONE[status]}>{REVIEW_STATUS_LABEL[status]}</Badge>;
}
