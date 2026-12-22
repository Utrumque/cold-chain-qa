export interface SimulationSettings {
  latencyMs: number;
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
