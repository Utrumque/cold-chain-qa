import { analyzeReadings } from '../domain/excursion';
import type {
  AuditEntry,
  Product,
  Reading,
  ReviewStatus,
  ShipmentDetail,
  StorageClass,
} from '../domain/types';
import { createRandom, type Random } from './random';

/**
 * Generates a realistic-looking set of shipments with logger traces.
 * Everything is derived from a seed, so the data is stable between reloads.
 * Times are relative to `now` so the demo always looks current.
 */

type ProductTemplate = Omit<Product, 'lot'>;

const LIMITS: Record<StorageClass, Pick<Product, 'range' | 'absoluteLimits'>> = {
  refrigerated: { range: { min: 2, max: 8 }, absoluteLimits: { min: 0, max: 25 } },
  frozen: { range: { min: -25, max: -15 }, absoluteLimits: { min: -60, max: -2 } },
  controlled_room: { range: { min: 15, max: 25 }, absoluteLimits: { min: 2, max: 40 } },
};

const PRODUCTS: ProductTemplate[] = [
  { name: 'Insulin glargine 100 U/mL', storageClass: 'refrigerated', stabilityBudgetMinutes: 720, ...LIMITS.refrigerated },
  { name: 'Influenza vaccine, quadrivalent', storageClass: 'refrigerated', stabilityBudgetMinutes: 360, ...LIMITS.refrigerated },
  { name: 'Adalimumab 40 mg pre-filled pen', storageClass: 'refrigerated', stabilityBudgetMinutes: 1440, ...LIMITS.refrigerated },
  { name: 'Hepatitis B vaccine 20 µg', storageClass: 'refrigerated', stabilityBudgetMinutes: 480, ...LIMITS.refrigerated },
  { name: 'Trastuzumab 150 mg vial', storageClass: 'refrigerated', stabilityBudgetMinutes: 600, ...LIMITS.refrigerated },
  { name: 'mRNA vaccine, multi-dose vial', storageClass: 'frozen', stabilityBudgetMinutes: 240, ...LIMITS.frozen },
  { name: 'Alprostadil 500 µg/mL', storageClass: 'frozen', stabilityBudgetMinutes: 180, ...LIMITS.frozen },
  { name: 'Amoxicillin 500 mg capsules', storageClass: 'controlled_room', stabilityBudgetMinutes: 2880, ...LIMITS.controlled_room },
  { name: 'Levothyroxine 100 µg tablets', storageClass: 'controlled_room', stabilityBudgetMinutes: 2160, ...LIMITS.controlled_room },
];

const ORIGINS = ['Basel, CH', 'Puurs, BE', 'Cork, IE', 'Indianapolis, US', 'Pune, IN', 'Kalundborg, DK'];
const DESTINATIONS = [
  'Rotterdam DC',
  'Frankfurt Hub',
  'Madrid Central Pharmacy',
  'Warsaw DC',
  'Lyon University Hospital',
  'Dublin DC',
  'Milan DC',
  'Stockholm Hub',
];
/** Fictional carriers. */
const CARRIERS = ['Arctic Freight', 'Polar Line Logistics', 'ThermoRoute', 'MedAir Cargo', 'BlueBox Couriers'];
const REVIEWERS = ['J. Okafor', 'M. Lindqvist', 'S. Brandt'];

export const READING_INTERVAL_MINUTES = 15;
const INTERVAL_MS = READING_INTERVAL_MINUTES * 60_000;
const HOUR_MS = 3_600_000;

let auditSeq = 0;
const audit = (at: number, actor: string, action: string, note?: string): AuditEntry => ({
  id: `a${++auditSeq}`,
  at: new Date(at).toISOString(),
  actor,
  action,
  ...(note ? { note } : {}),
});

type ExcursionPlan = 'none' | 'minor' | 'major' | 'critical' | 'breach';

function planExcursion(rng: Random): ExcursionPlan {
  const roll = rng.next();
  if (roll < 0.4) return 'none';
  if (roll < 0.65) return 'minor';
  if (roll < 0.82) return 'major';
  if (roll < 0.94) return 'critical';
  return 'breach';
}

/** Builds the logger trace and injects an excursion shaped like a real one (ramp, plateau, recovery). */
function generateReadings(
  rng: Random,
  product: ProductTemplate,
  startMs: number,
  count: number,
  plan: ExcursionPlan,
): Reading[] {
  const { range, absoluteLimits, stabilityBudgetMinutes } = product;
  const mid = (range.min + range.max) / 2;
  const halfBand = (range.max - range.min) / 2;
  const temps: number[] = [];

  // Bounded random walk around the middle of the range.
  let t = mid;
  for (let i = 0; i < count; i++) {
    t += rng.between(-0.35, 0.35) + (mid - t) * 0.08;
    t = Math.min(mid + halfBand * 0.7, Math.max(mid - halfBand * 0.7, t));
    temps.push(t);
  }

  if (plan !== 'none' && count > 12) {
    const budgetReadings = stabilityBudgetMinutes / READING_INTERVAL_MINUTES;
    const share = { minor: rng.between(0.1, 0.4), major: rng.between(0.6, 0.9), critical: rng.between(1.2, 1.8), breach: rng.between(0.05, 0.2) }[plan];
    const length = Math.max(2, Math.min(count - 4, Math.round(budgetReadings * share)));
    const start = rng.int(2, Math.max(2, count - length - 2));

    // Limit breaches: freezing for 2–8 °C products (the classic failure),
    // warming for everything else (e.g. dry ice running out).
    const goesLow = plan === 'breach' ? product.storageClass === 'refrigerated' : rng.chance(0.25);
    const edge = goesLow ? range.min : range.max;
    const sign = goesLow ? -1 : 1;
    const depth =
      plan === 'breach'
        ? Math.abs((goesLow ? absoluteLimits.min : absoluteLimits.max) - edge) + rng.between(0.3, 1.5)
        : rng.between(0.6, Math.min(4, Math.abs((goesLow ? absoluteLimits.min : absoluteLimits.max) - edge) * 0.6));

    for (let i = 0; i < length; i++) {
      const ramp = Math.min(1, (i + 1) / 3, (length - i) / 3);
      const target = edge + sign * (0.2 + depth * ramp) + rng.between(-0.2, 0.2);
      // Keep the plateau on the correct side of the limit so durations match the plan.
      temps[start + i] = goesLow ? Math.min(target, edge - 0.1) : Math.max(target, edge + 0.1);
    }
  }

  return temps.map((tempC, i) => ({
    at: new Date(startMs + i * INTERVAL_MS).toISOString(),
    tempC: Math.round(tempC * 10) / 10,
  }));
}

function lotNumber(rng: Random): string {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  return `${rng.pick([...letters])}${rng.pick([...letters])}${rng.int(1000, 9999)}`;
}

export interface GenerateOptions {
  seed?: number;
  count?: number;
  now?: number;
}

export function generateShipments({
  seed = 20261222,
  count = 48,
  now = Date.now(),
}: GenerateOptions = {}): ShipmentDetail[] {
  const rng = createRandom(seed);
  // Align to the logging grid so timestamps look like real logger output.
  const nowMs = Math.floor(now / INTERVAL_MS) * INTERVAL_MS;
  auditSeq = 0;

  return Array.from({ length: count }, (_, index): ShipmentDetail => {
    const template = rng.pick(PRODUCTS);
    const product: Product = { ...template, lot: lotNumber(rng) };
    const transitHours = rng.int(18, 96);
    const departedMs = nowMs - rng.int(8, 110) * HOUR_MS;
    const etaMs = departedMs + transitHours * HOUR_MS;
    const delivered = etaMs <= nowMs;
    const lastReadingMs = Math.min(nowMs, etaMs);
    const readingCount = Math.floor((lastReadingMs - departedMs) / INTERVAL_MS) + 1;
    const plan = planExcursion(rng);

    const readings = generateReadings(rng, template, departedMs, readingCount, plan);
    const analysis = analyzeReadings(readings, product, READING_INTERVAL_MINUTES);

    const log: AuditEntry[] = [audit(departedMs, 'System', 'Shipment departed, logger started')];
    const firstExcursion = analysis.excursions[0];
    if (firstExcursion) {
      log.push(audit(Date.parse(firstExcursion.startAt), 'Logger', 'Temperature excursion detected'));
    }
    if (delivered) log.push(audit(etaMs, 'System', 'Delivered, logger data uploaded'));

    let reviewStatus: ReviewStatus = 'awaiting_review';
    let updatedMs = lastReadingMs;
    if (analysis.severity === 'none') {
      reviewStatus = 'auto_cleared';
    } else if (delivered && rng.chance(0.45)) {
      const reviewer = rng.pick(REVIEWERS);
      updatedMs = Math.min(nowMs, etaMs + rng.int(1, 6) * HOUR_MS);
      if (analysis.severity === 'critical') {
        reviewStatus = rng.chance(0.5) ? 'rejected' : 'quarantined';
      } else {
        reviewStatus = rng.chance(0.75) ? 'released' : 'quarantined';
      }
      const action = { released: 'Released', quarantined: 'Quarantined', rejected: 'Rejected' }[
        reviewStatus as 'released' | 'quarantined' | 'rejected'
      ];
      log.push(
        audit(
          updatedMs,
          reviewer,
          action,
          reviewStatus === 'released'
            ? 'Excursion within stability data on file. Stock fit for use.'
            : reviewStatus === 'quarantined'
              ? 'Holding stock, stability query raised with manufacturer.'
              : 'Exposure outside stability data. Stock to be destroyed.',
        ),
      );
    }

    return {
      id: `CC-${24811 + index}`,
      product,
      loggerId: `TL-${Math.floor(rng.next() * 0xffffff)
        .toString(16)
        .toUpperCase()
        .padStart(6, '0')}`,
      origin: rng.pick(ORIGINS),
      destination: rng.pick(DESTINATIONS),
      carrier: rng.pick(CARRIERS),
      departedAt: new Date(departedMs).toISOString(),
      etaAt: new Date(etaMs).toISOString(),
      transitStatus: delivered ? 'delivered' : 'in_transit',
      severity: analysis.severity,
      excursionMinutes: analysis.totalMinutes,
      stabilityBudgetMinutes: product.stabilityBudgetMinutes,
      peakDeviationC: analysis.peakDeviationC,
      reviewStatus,
      updatedAt: new Date(updatedMs).toISOString(),
      readingIntervalMinutes: READING_INTERVAL_MINUTES,
      readings,
      excursions: analysis.excursions,
      auditLog: log.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    };
  });
}
