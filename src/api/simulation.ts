/**
 * Knobs for the fake network, so loading and error states can be demonstrated
 * from the UI ("Demo controls" in the footer) and controlled in tests.
 */
export interface SimulationSettings {
  latencyMs: number;
  /** 0–1, chance that any request fails with a 503. */
  failureRate: number;
}

const DEFAULTS: SimulationSettings = { latencyMs: 650, failureRate: 0 };

let settings: SimulationSettings = { ...DEFAULTS };
const listeners = new Set<() => void>();

export const getSimulation = () => settings;

export function setSimulation(patch: Partial<SimulationSettings>) {
  settings = { ...settings, ...patch };
  listeners.forEach((listener) => listener());
}

export const resetSimulation = () => setSimulation(DEFAULTS);

export function subscribeSimulation(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
