import { analyzeReadings } from '../domain/excursion';
import type { Product, ShipmentDetail } from '../domain/types';

const START = Date.UTC(2026, 11, 1, 8, 0);

export const fridgeProduct: Product = {
  name: 'Insulin glargine 100 U/mL',
  lot: 'AB1234',
  storageClass: 'refrigerated',
  range: { min: 2, max: 8 },
  absoluteLimits: { min: 0, max: 25 },
  stabilityBudgetMinutes: 600,
};

export const readingsFrom = (temps: number[], startMs = START) =>
  temps.map((tempC, i) => ({ at: new Date(startMs + i * 15 * 60_000).toISOString(), tempC }));

/** A consistent shipment whose analysis fields are derived from its readings. */
export function makeShipment(
  overrides: Partial<ShipmentDetail> & { temps?: number[] } = {},
): ShipmentDetail {
  const { temps = [5, 5, 9, 10, 9, 5, 5], ...rest } = overrides;
  const product = rest.product ?? fridgeProduct;
  const readings = readingsFrom(temps);
  const analysis = analyzeReadings(readings, product, 15);
  const last = readings[readings.length - 1]!.at;

  return {
    id: 'CC-1',
    product,
    loggerId: 'TL-00AA11',
    origin: 'Basel, CH',
    destination: 'Rotterdam DC',
    carrier: 'ThermoRoute',
    departedAt: readings[0]!.at,
    etaAt: last,
    transitStatus: 'delivered',
    severity: analysis.severity,
    excursionMinutes: analysis.totalMinutes,
    stabilityBudgetMinutes: product.stabilityBudgetMinutes,
    peakDeviationC: analysis.peakDeviationC,
    reviewStatus: analysis.severity === 'none' ? 'auto_cleared' : 'awaiting_review',
    updatedAt: last,
    readingIntervalMinutes: 15,
    readings,
    excursions: analysis.excursions,
    auditLog: [{ id: 'a1', at: readings[0]!.at, actor: 'System', action: 'Shipment departed, logger started' }],
    ...rest,
  };
}
