import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { errorMessage, isNotFound } from '../../api/errors';
import { Skeleton } from '../../components/ui/Skeleton';
import { ErrorState, StatePanel } from '../../components/ui/StatePanel';
import { TRANSIT_LABEL } from '../../domain/labels';
import { Badge } from '../../components/ui/Badge';
import { useShipment } from './api';
import { AuditTrail, ExcursionTable, ShipmentFacts } from './components/DetailSections';
import { DispositionPanel } from './components/DispositionPanel';
import { ReviewStatusBadge, SeverityBadge } from './components/StatusBadges';
import { TemperatureChart } from './components/TemperatureChart';
import styles from './ShipmentDetailPage.module.css';

function useBackToQueueHref() {
  const location = useLocation();
  const fromSearch = (location.state as { fromSearch?: string } | null)?.fromSearch;
  return `/shipments${fromSearch ?? ''}`;
}

export function ShipmentDetailPage() {
  const { id = '' } = useParams();
  const backHref = useBackToQueueHref();
  const { data: shipment, isPending, isError, error, refetch, isRefetching } = useShipment(id);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Client-side navigation doesn't move focus. Put it on the page heading so
  // screen-reader and keyboard users start at the top of the new content.
  const loadedId = shipment?.id;
  useEffect(() => {
    if (loadedId) headingRef.current?.focus();
  }, [loadedId]);

  const backLink = (
    <Link to={backHref} className={styles.back}>
      ← Back to queue
    </Link>
  );

  if (isPending) {
    return (
      <>
        {backLink}
        <div aria-busy="true" className={styles.loading}>
          <p role="status" className="visually-hidden">
            Loading shipment {id}…
          </p>
          <Skeleton width="220px" height="32px" />
          <Skeleton width="340px" />
          <div className={styles.layout}>
            <Skeleton height="300px" />
            <Skeleton height="300px" />
          </div>
        </div>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <title>{`${id} · Cold-Chain QA`}</title>
        {backLink}
        {isNotFound(error) ? (
          <StatePanel title="Shipment not found" action={<Link to="/shipments">Go to the review queue</Link>}>
            <p>
              There is no shipment with the ID <span className="mono">{id}</span>. It may have been mistyped.
            </p>
          </StatePanel>
        ) : (
          <ErrorState
            title={`Could not load shipment ${id}`}
            message={errorMessage(error)}
            onRetry={() => refetch()}
            retrying={isRefetching}
          />
        )}
      </>
    );
  }

  return (
    <>
      <title>{`${shipment.id} · ${shipment.product.name} · Cold-Chain QA`}</title>
      {backLink}

      <header className={styles.header}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          <span className="mono">{shipment.id}</span>
          <span className={styles.subtitle}>
            {shipment.product.name} · Lot <span className="mono">{shipment.product.lot}</span>
          </span>
        </h1>
        <div className={styles.badges}>
          <SeverityBadge severity={shipment.severity} />
          <ReviewStatusBadge status={shipment.reviewStatus} />
          <Badge>{TRANSIT_LABEL[shipment.transitStatus]}</Badge>
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.main}>
          <Card title="Temperature trace" className={styles.orderChart}>
            <TemperatureChart
              readings={shipment.readings}
              range={shipment.product.range}
              absoluteLimits={shipment.product.absoluteLimits}
              excursions={shipment.excursions}
              intervalMinutes={shipment.readingIntervalMinutes}
            />
          </Card>
          <Card title={`Excursions (${shipment.excursions.length})`} className={styles.orderExcursions}>
            <ExcursionTable excursions={shipment.excursions} />
          </Card>
          <Card title="Audit trail" className={styles.orderAudit}>
            <AuditTrail entries={shipment.auditLog} />
          </Card>
        </div>

        <aside className={styles.side} aria-label="Decision and shipment details">
          <section className={`${styles.card} ${styles.decision} ${styles.orderDecision}`}>
            <DispositionPanel shipment={shipment} />
          </section>
          <Card title="Shipment details" className={styles.orderFacts}>
            <ShipmentFacts shipment={shipment} />
          </Card>
        </aside>
      </div>
    </>
  );
}

function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${styles.card} ${className ?? ''}`} aria-label={title}>
      <h2 className={styles.cardTitle}>{title}</h2>
      {children}
    </section>
  );
}
