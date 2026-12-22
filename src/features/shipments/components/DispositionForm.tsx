import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../../components/ui/Button';
import { DECISION_HINT, DECISION_LABEL } from '../../../domain/labels';
import {
  decisionOptions,
  requiredNoteLength,
  validateDisposition,
  type DispositionError,
} from '../../../domain/review';
import type { Decision, ReviewStatus, Severity } from '../../../domain/types';
import styles from './DispositionForm.module.css';

export interface DispositionFormProps {
  status: ReviewStatus;
  severity: Severity;
  onSubmit: (values: { decision: Decision; note: string }) => void;
  isSubmitting?: boolean;
  /** Message from the last failed submit. Input is kept so nothing is lost. */
  submitError?: string | null;
}

const SUBMIT_LABEL: Record<Decision, string> = {
  release: 'Release shipment',
  quarantine: 'Quarantine shipment',
  reject: 'Reject shipment',
};

/**
 * Presentational form: knows the rules (from the domain layer) but not how the
 * decision is saved. The container passes `onSubmit`, which keeps this easy
 * to test and reuse.
 */
export function DispositionForm({
  status,
  severity,
  onSubmit,
  isSubmitting = false,
  submitError,
}: DispositionFormProps) {
  const id = useId();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [attempted, setAttempted] = useState(false);
  const firstRadioRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const options = decisionOptions(status, severity);
  // Validate live only after the first submit, so people aren't scolded while typing.
  const errors: DispositionError[] = attempted
    ? validateDisposition({ decision, note }, { status, severity })
    : [];
  const decisionError = errors.find((e) => e.field === 'decision')?.message;
  const noteError = errors.find((e) => e.field === 'note')?.message;
  const minLength = decision ? requiredNoteLength(decision, severity) : requiredNoteLength('quarantine', severity);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    const problems = validateDisposition({ decision, note }, { status, severity });
    if (problems.length > 0) {
      // Send focus to the first problem; its error is announced via aria-describedby.
      if (problems[0]!.field === 'decision') firstRadioRef.current?.focus();
      else noteRef.current?.focus();
      return;
    }
    onSubmit({ decision: decision!, note: note.trim() });
  };

  const firstEnabled = options.find((o) => o.allowed)?.decision;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className={styles.heading}>
        Record disposition
      </h2>

      <fieldset
        className={styles.fieldset}
        aria-invalid={decisionError ? true : undefined}
        aria-describedby={decisionError ? `${id}-decision-error` : undefined}
        disabled={isSubmitting}
      >
        <legend className={styles.label}>Decision</legend>
        {decisionError && (
          <p id={`${id}-decision-error`} className={styles.error}>
            {decisionError}
          </p>
        )}
        <div className={styles.options}>
          {options.map((option) => (
            <label
              key={option.decision}
              className={`${styles.option} ${!option.allowed ? styles.optionDisabled : ''} ${
                decision === option.decision ? styles.optionSelected : ''
              }`}
            >
              <input
                ref={option.decision === firstEnabled ? firstRadioRef : undefined}
                type="radio"
                name={`${id}-decision`}
                value={option.decision}
                checked={decision === option.decision}
                disabled={!option.allowed}
                onChange={() => setDecision(option.decision)}
                aria-describedby={`${id}-${option.decision}-hint`}
              />
              <span>
                <span className={styles.optionTitle}>{DECISION_LABEL[option.decision]}</span>
                <span id={`${id}-${option.decision}-hint`} className={styles.hint}>
                  {option.allowed ? DECISION_HINT[option.decision] : option.reason}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor={`${id}-note`} className={styles.label}>
          Justification
        </label>
        <p id={`${id}-note-hint`} className={styles.hint}>
          At least {minLength} characters. Saved to the audit trail with your name and the time.
        </p>
        <textarea
          ref={noteRef}
          id={`${id}-note`}
          className={styles.textarea}
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={isSubmitting}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={[`${id}-note-hint`, noteError && `${id}-note-error`].filter(Boolean).join(' ')}
        />
        <div className={styles.noteFooter}>
          {noteError ? (
            <p id={`${id}-note-error`} className={styles.error}>
              {noteError}
            </p>
          ) : (
            <span />
          )}
          <span className={styles.counter} aria-hidden="true">
            {note.trim().length}/{minLength}
          </span>
        </div>
      </div>

      {submitError && (
        <div role="alert" className={styles.submitError}>
          <strong>Not saved.</strong> {submitError}
        </div>
      )}

      <Button
        type="submit"
        variant={decision === 'reject' ? 'danger' : 'primary'}
        disabled={isSubmitting}
        className={styles.submit}
      >
        {isSubmitting ? 'Saving…' : decision ? SUBMIT_LABEL[decision] : 'Record disposition'}
      </Button>
    </form>
  );
}
