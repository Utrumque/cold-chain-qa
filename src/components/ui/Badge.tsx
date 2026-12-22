import type { ReactNode } from 'react';
import styles from './Badge.module.css';

export type Tone = 'neutral' | 'ok' | 'info' | 'warn' | 'danger' | 'critical';

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}

/** Status pill. Always carries text, so meaning never depends on colour alone. */
export function Badge({ tone = 'neutral', children, title }: BadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`} title={title}>
      {children}
    </span>
  );
}
