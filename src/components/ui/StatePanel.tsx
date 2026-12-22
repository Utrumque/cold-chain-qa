import type { ReactNode } from 'react';
import { Button } from './Button';
import styles from './StatePanel.module.css';

interface StatePanelProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'error';
  /** Heading level, so the panel fits the page outline it is placed in. */
  headingLevel?: 2 | 3;
}

/** Shared layout for empty, error and "not found" states. */
export function StatePanel({ title, children, action, tone = 'neutral', headingLevel = 2 }: StatePanelProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={`${styles.panel} ${styles[tone]}`} role={tone === 'error' ? 'alert' : undefined}>
      <span className={styles.icon} aria-hidden="true">
        {tone === 'error' ? '!' : 'i'}
      </span>
      <Heading className={styles.title}>{title}</Heading>
      {children && <div className={styles.body}>{children}</div>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function ErrorState({ title = 'Could not load data', message, onRetry, retrying }: ErrorStateProps) {
  return (
    <StatePanel
      tone="error"
      title={title}
      action={
        onRetry && (
          <Button variant="primary" onClick={onRetry} disabled={retrying}>
            {retrying ? 'Retrying…' : 'Try again'}
          </Button>
        )
      }
    >
      <p>{message}</p>
    </StatePanel>
  );
}
