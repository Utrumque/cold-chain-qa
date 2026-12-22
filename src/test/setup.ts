import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetDb } from '@/entities/shipment/testing';
import { resetSimulation, setSimulation } from '@/shared/api';

window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

beforeEach(() => {
  setSimulation({ latencyMs: 0, failureRate: 0 });
});

afterEach(() => {
  cleanup();
  resetDb();
  resetSimulation();
});
