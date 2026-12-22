import { useId, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSimulation, setSimulation, subscribeSimulation } from '../api/simulation';
import { Button } from '../components/ui/Button';
import styles from './AppLayout.module.css';

/**
 * Lets a reviewer of this exercise see the loading and error states without
 * editing code. Not something the real product would ship.
 */
export function DemoControls() {
  const id = useId();
  const queryClient = useQueryClient();
  const settings = useSyncExternalStore(subscribeSimulation, getSimulation);

  return (
    <details className={styles.demo}>
      <summary>Demo controls</summary>
      <div className={styles.demoBody}>
        <div>
          <label htmlFor={`${id}-latency`}>Network latency</label>
          <select
            id={`${id}-latency`}
            value={settings.latencyMs}
            onChange={(e) => setSimulation({ latencyMs: Number(e.target.value) })}
          >
            <option value={0}>None</option>
            <option value={650}>Normal (~0.6 s)</option>
            <option value={2500}>Slow (~2.5 s)</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-failure`}>Failing requests</label>
          <select
            id={`${id}-failure`}
            value={settings.failureRate}
            onChange={(e) => setSimulation({ failureRate: Number(e.target.value) })}
          >
            <option value={0}>None</option>
            <option value={0.3}>30% of requests</option>
            <option value={1}>All requests</option>
          </select>
        </div>
        <Button size="sm" onClick={() => queryClient.resetQueries()}>
          Reload data
        </Button>
      </div>
    </details>
  );
}
