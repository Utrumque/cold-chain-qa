import { statusForDecision, validateDisposition } from '../model/review';
import type { DispositionInput, ShipmentDetail, ShipmentSummary } from '../model/types';
import { ApiError, getSimulation } from '@/shared/api';
import { generateShipments } from './mockData';

export const CURRENT_USER = 'You (QA)';

let db: Map<string, ShipmentDetail> | null = null;

function getDb() {
  db ??= new Map(generateShipments().map((s) => [s.id, s]));
  return db;
}

export function resetDb(shipments?: ShipmentDetail[]) {
  db = shipments ? new Map(shipments.map((s) => [s.id, s])) : null;
}

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (ms <= 0) return resolve();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

async function network(signal?: AbortSignal) {
  const { latencyMs, failureRate } = getSimulation();
  await wait(latencyMs * (0.6 + Math.random() * 0.8), signal);
  if (failureRate > 0 && Math.random() < failureRate) {
    throw new ApiError('The server is not responding. Check your connection and try again.', 503);
  }
}

function toSummary(s: ShipmentDetail): ShipmentSummary {
  return {
    id: s.id,
    product: { name: s.product.name, lot: s.product.lot, storageClass: s.product.storageClass },
    origin: s.origin,
    destination: s.destination,
    carrier: s.carrier,
    departedAt: s.departedAt,
    etaAt: s.etaAt,
    transitStatus: s.transitStatus,
    severity: s.severity,
    excursionMinutes: s.excursionMinutes,
    stabilityBudgetMinutes: s.stabilityBudgetMinutes,
    peakDeviationC: s.peakDeviationC,
    reviewStatus: s.reviewStatus,
    updatedAt: s.updatedAt,
  };
}

export async function fetchShipments(signal?: AbortSignal): Promise<ShipmentSummary[]> {
  await network(signal);
  return [...getDb().values()].map(toSummary);
}

export async function fetchShipment(id: string, signal?: AbortSignal): Promise<ShipmentDetail> {
  await network(signal);
  const shipment = getDb().get(id);
  if (!shipment) throw new ApiError(`Shipment ${id} was not found.`, 404);
  return structuredClone(shipment);
}

export async function submitDisposition(input: DispositionInput): Promise<ShipmentDetail> {
  await network();
  const shipment = getDb().get(input.shipmentId);
  if (!shipment) throw new ApiError(`Shipment ${input.shipmentId} was not found.`, 404);

  const [problem] = validateDisposition(input, {
    status: shipment.reviewStatus,
    severity: shipment.severity,
  });
  if (problem) throw new ApiError(problem.message, 422);

  const now = new Date().toISOString();
  const status = statusForDecision(input.decision);
  const updated: ShipmentDetail = {
    ...shipment,
    reviewStatus: status,
    updatedAt: now,
    auditLog: [
      ...shipment.auditLog,
      {
        id: `a-${shipment.id}-${shipment.auditLog.length + 1}`,
        at: now,
        actor: CURRENT_USER,
        action: { released: 'Released', quarantined: 'Quarantined', rejected: 'Rejected' }[
          status as 'released' | 'quarantined' | 'rejected'
        ],
        note: input.note.trim(),
      },
    ],
  };
  getDb().set(updated.id, updated);
  return structuredClone(updated);
}

export { toSummary };

export const peekShipment = (id: string) => getDb().get(id);
