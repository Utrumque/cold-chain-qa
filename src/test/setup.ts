import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetDb } from '../api/shipmentsApi';
import { resetSimulation, setSimulation } from '../api/simulation';

// jsdom has no layout engine; ScrollRestoration calls this.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

beforeEach(() => {
  setSimulation({ latencyMs: 0, failureRate: 0 });
});

afterEach(() => {
  cleanup();
  resetDb();
  resetSimulation();
});
