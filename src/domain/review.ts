import type { Decision, ReviewStatus, Severity } from './types';

/**
 * Disposition rules. They live in the domain layer so the UI (to guide the
 * reviewer) and the mock API (to reject bad requests) enforce the same thing.
 */

const DECISION_TO_STATUS: Record<Decision, ReviewStatus> = {
  release: 'released',
  quarantine: 'quarantined',
  reject: 'rejected',
};

/** Which decisions can be recorded from each review status. */
const ALLOWED_DECISIONS: Record<ReviewStatus, readonly Decision[]> = {
  awaiting_review: ['release', 'quarantine', 'reject'],
  // Quarantine is a holding state while QA investigates; it must be closed out.
  quarantined: ['release', 'reject'],
  released: [],
  rejected: [],
  auto_cleared: [],
};

export const MIN_NOTE_LENGTH = 10;
/** Releasing stock that used most of its stability budget needs a real rationale. */
export const MIN_RELEASE_JUSTIFICATION_LENGTH = 40;

export function statusForDecision(decision: Decision): ReviewStatus {
  return DECISION_TO_STATUS[decision];
}

export function isFinal(status: ReviewStatus): boolean {
  return ALLOWED_DECISIONS[status].length === 0;
}

export interface DecisionOption {
  decision: Decision;
  allowed: boolean;
  /** Why the option is unavailable, shown next to it in the UI. */
  reason?: string;
}

export function decisionOptions(status: ReviewStatus, severity: Severity): DecisionOption[] {
  const allowedFromStatus = ALLOWED_DECISIONS[status];
  return (['release', 'quarantine', 'reject'] as const).map((decision) => {
    if (!allowedFromStatus.includes(decision)) {
      const reason =
        status === 'quarantined' && decision === 'quarantine'
          ? 'Already in quarantine.'
          : 'Not available from the current status.';
      return { decision, allowed: false, reason };
    }
    if (decision === 'release' && severity === 'critical') {
      return {
        decision,
        allowed: false,
        reason: 'Critical excursions exceed stability data and cannot be released.',
      };
    }
    return { decision, allowed: true };
  });
}

export function requiredNoteLength(decision: Decision, severity: Severity): number {
  return decision === 'release' && severity === 'major'
    ? MIN_RELEASE_JUSTIFICATION_LENGTH
    : MIN_NOTE_LENGTH;
}

export type DispositionError =
  | { field: 'decision'; message: string }
  | { field: 'note'; message: string };

/** Returns every problem with a disposition, or an empty list when it is valid. */
export function validateDisposition(
  input: { decision: Decision | null; note: string },
  context: { status: ReviewStatus; severity: Severity },
): DispositionError[] {
  const errors: DispositionError[] = [];
  const { decision } = input;

  if (!decision) {
    errors.push({ field: 'decision', message: 'Choose a disposition.' });
  } else {
    const option = decisionOptions(context.status, context.severity).find(
      (o) => o.decision === decision,
    );
    if (!option?.allowed) {
      errors.push({ field: 'decision', message: option?.reason ?? 'This disposition is not allowed.' });
    }
  }

  const minLength = decision ? requiredNoteLength(decision, context.severity) : MIN_NOTE_LENGTH;
  const noteLength = input.note.trim().length;
  if (noteLength < minLength) {
    errors.push({
      field: 'note',
      message:
        noteLength === 0
          ? 'Add a note explaining the decision. It is kept in the audit trail.'
          : `The note needs at least ${minLength} characters (currently ${noteLength}).`,
    });
  }

  return errors;
}
