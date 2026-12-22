import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../../api/errors';
import { REVIEW_STATUS_LABEL } from '../../../domain/labels';
import { isFinal } from '../../../domain/review';
import { applyQuery, DEFAULT_QUERY } from '../../../domain/shipmentQuery';
import type { ShipmentDetail } from '../../../domain/types';
import { formatDateTime } from '../../../lib/format';
import { useShipments, useSubmitDisposition } from '../api';
import { DispositionForm } from './DispositionForm';
import styles from './DispositionPanel.module.css';

/** Container: wires the form to the mutation and handles what happens after a save. */
export function DispositionPanel({ shipment }: { shipment: ShipmentDetail }) {
  const mutation = useSubmitDisposition();
  const { data: queue } = useShipments();
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);

  // Clear leftovers when moving to another shipment ("Review next").
  const { reset } = mutation;
  useEffect(() => {
    setSavedMessage(null);
    reset();
  }, [shipment.id, reset]);

  useEffect(() => {
    if (savedMessage) confirmationRef.current?.focus();
  }, [savedMessage]);

  // The most urgent other shipment still needing a decision, so reviewers can keep going.
  const next = useMemo(
    () => (queue ? applyQuery(queue, DEFAULT_QUERY).find((s) => s.id !== shipment.id) : undefined),
    [queue, shipment.id],
  );

  const lastDecision = [...shipment.auditLog]
    .reverse()
    .find((e) => ['Released', 'Quarantined', 'Rejected'].includes(e.action));

  return (
    <div className={styles.panel}>
      {savedMessage && (
        <div ref={confirmationRef} tabIndex={-1} role="status" className={styles.saved}>
          <p>
            <strong>{savedMessage}</strong> The decision was added to the audit trail.
          </p>
          {next ? (
            <Link to={`/shipments/${next.id}`} className={styles.nextLink}>
              Review next: <span className="mono">{next.id}</span> →
            </Link>
          ) : (
            <Link to="/shipments" className={styles.nextLink}>
              Queue is clear. Back to the queue
            </Link>
          )}
        </div>
      )}

      {shipment.reviewStatus === 'auto_cleared' ? (
        <div className={styles.outcome}>
          <h2 className={styles.heading}>No decision needed</h2>
          <p>Every reading stayed within the labelled range, so this shipment was cleared automatically.</p>
        </div>
      ) : isFinal(shipment.reviewStatus) ? (
        <div className={styles.outcome}>
          <h2 className={styles.heading}>{REVIEW_STATUS_LABEL[shipment.reviewStatus]}</h2>
          {lastDecision && (
            <>
              <p className={styles.meta}>
                by {lastDecision.actor} · {formatDateTime(lastDecision.at)}
              </p>
              {lastDecision.note && <blockquote className={styles.note}>{lastDecision.note}</blockquote>}
            </>
          )}
          <p className={styles.meta}>This decision is final.</p>
        </div>
      ) : (
        <>
          {shipment.reviewStatus === 'quarantined' && lastDecision && (
            <p className={styles.quarantineNote}>
              Quarantined by {lastDecision.actor} on {formatDateTime(lastDecision.at)}. Close it out by
              releasing or rejecting the stock.
            </p>
          )}
          <DispositionForm
            // Remount on status change so a quarantined shipment starts with a fresh form.
            key={shipment.reviewStatus}
            status={shipment.reviewStatus}
            severity={shipment.severity}
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? errorMessage(mutation.error) : null}
            onSubmit={({ decision, note }) =>
              mutation.mutate(
                { shipmentId: shipment.id, decision, note },
                {
                  onSuccess: (updated) =>
                    setSavedMessage(`${updated.id} ${REVIEW_STATUS_LABEL[updated.reviewStatus].toLowerCase()}.`),
                },
              )
            }
          />
        </>
      )}
    </div>
  );
}
