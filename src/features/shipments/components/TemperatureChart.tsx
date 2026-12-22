import { memo, useId, useMemo, useState } from 'react';
import type { Excursion, Reading, TemperatureRange } from '../../../domain/types';
import { formatDateTime, formatDuration, formatTemp, formatTime } from '../../../lib/format';
import styles from './TemperatureChart.module.css';

interface TemperatureChartProps {
  readings: Reading[];
  range: TemperatureRange;
  absoluteLimits: TemperatureRange;
  excursions: Excursion[];
  intervalMinutes: number;
}

const WIDTH = 640;
const HEIGHT = 250;
const PAD = { top: 16, right: 12, bottom: 30, left: 44 };
const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

function niceStep(span: number, targetTicks: number) {
  const raw = span / targetTicks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const nice = normalized < 1.5 ? 1 : normalized < 3 ? 2 : normalized < 7 ? 5 : 10;
  return nice * magnitude;
}

/**
 * Logger trace with the allowed band and excursions highlighted.
 *
 * Hand-rolled SVG instead of a chart library: it's one chart, and doing it
 * directly keeps the bundle small and gives full control over accessibility
 * (a text summary plus an optional data table for screen-reader users).
 */
export const TemperatureChart = memo(function TemperatureChart({
  readings,
  range,
  absoluteLimits,
  excursions,
  intervalMinutes,
}: TemperatureChartProps) {
  const id = useId();
  const [showTable, setShowTable] = useState(false);

  const geometry = useMemo(() => {
    if (readings.length < 2) return null;
    const temps = readings.map((r) => r.tempC);
    // Always show the full allowed band, plus a margin, even if the trace is flat.
    const lo = Math.min(...temps, range.min) - 1.5;
    const hi = Math.max(...temps, range.max) + 1.5;
    const t0 = Date.parse(readings[0]!.at);
    const t1 = Date.parse(readings[readings.length - 1]!.at);

    const x = (iso: string) => PAD.left + ((Date.parse(iso) - t0) / (t1 - t0)) * PLOT_W;
    const y = (c: number) => PAD.top + (1 - (c - lo) / (hi - lo)) * PLOT_H;

    const line = readings.map((r, i) => `${i ? 'L' : 'M'}${x(r.at).toFixed(1)},${y(r.tempC).toFixed(1)}`).join('');

    const step = niceStep(hi - lo, 5);
    const yTicks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yTicks.push(Number(v.toFixed(2)));

    const xTicks = Array.from({ length: 6 }, (_, i) => {
      const at = new Date(t0 + ((t1 - t0) * i) / 5).toISOString();
      return { at, x: x(at) };
    });

    const halfStep = (intervalMinutes * 60_000 * PLOT_W) / (t1 - t0) / 2;
    const bands = excursions.map((e) => ({
      key: e.startAt,
      x: Math.max(PAD.left, x(e.startAt) - halfStep),
      width: Math.max(2, x(e.endAt) - x(e.startAt) + halfStep * 2),
      direction: e.direction,
    }));

    const limitLines = [absoluteLimits.min, absoluteLimits.max]
      .filter((v) => v > lo && v < hi)
      .map((v) => ({ value: v, y: y(v) }));

    return { x, y, line, yTicks, xTicks, bands, limitLines, lo, hi };
  }, [readings, range, absoluteLimits, excursions, intervalMinutes]);

  if (!geometry) {
    return <p className={styles.empty}>Not enough logger readings to draw a chart yet.</p>;
  }

  const temps = readings.map((r) => r.tempC);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const total = excursions.reduce((sum, e) => sum + e.durationMinutes, 0);
  const summary =
    `${readings.length} readings from ${formatDateTime(readings[0]!.at)} to ` +
    `${formatDateTime(readings[readings.length - 1]!.at)}. Range ${formatTemp(min)} to ${formatTemp(max)}; ` +
    `allowed ${formatTemp(range.min)} to ${formatTemp(range.max)}. ` +
    (excursions.length
      ? `${excursions.length} excursion${excursions.length > 1 ? 's' : ''}, ${formatDuration(total)} out of range in total.`
      : 'No excursions.');

  const { y, line, yTicks, xTicks, bands, limitLines } = geometry;

  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.svg}
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
      >
        <title id={`${id}-title`}>Logger temperature over time</title>
        <desc id={`${id}-desc`}>{summary}</desc>

        {bands.map((b) => (
          <rect
            key={b.key}
            x={b.x}
            y={PAD.top}
            width={b.width}
            height={PLOT_H}
            className={styles.excursionBand}
          />
        ))}

        <rect
          x={PAD.left}
          y={y(range.max)}
          width={PLOT_W}
          height={y(range.min) - y(range.max)}
          className={styles.allowedBand}
        />

        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(v)} y2={y(v)} className={styles.grid} />
            <text x={PAD.left - 8} y={y(v)} className={styles.yLabel}>
              {v < 0 ? `−${Math.abs(v)}°` : `${v}°`}
            </text>
          </g>
        ))}

        {xTicks.map((t) => (
          <text key={t.at} x={t.x} y={HEIGHT - 10} className={styles.xLabel}>
            {formatTime(t.at)}
          </text>
        ))}

        {[range.min, range.max].map((v) => (
          <line key={v} x1={PAD.left} x2={WIDTH - PAD.right} y1={y(v)} y2={y(v)} className={styles.rangeLine} />
        ))}

        {limitLines.map((l) => (
          <g key={l.value}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={l.y} y2={l.y} className={styles.limitLine} />
            <text x={WIDTH - PAD.right - 4} y={l.y - 4} className={styles.limitLabel}>
              Absolute limit {formatTemp(l.value)}
            </text>
          </g>
        ))}

        <path d={line} className={styles.line} />
      </svg>

      <figcaption className={styles.legend}>
        <span>
          <i className={styles.keyLine} aria-hidden="true" /> Product temperature
        </span>
        <span>
          <i className={styles.keyAllowed} aria-hidden="true" /> Labelled range {formatTemp(range.min)} to{' '}
          {formatTemp(range.max)}
        </span>
        <span>
          <i className={styles.keyExcursion} aria-hidden="true" /> Excursion
        </span>
        {limitLines.length > 0 && (
          <span>
            <i className={styles.keyLimit} aria-hidden="true" /> Absolute limit
          </span>
        )}
      </figcaption>

      <button
        type="button"
        className={styles.tableToggle}
        aria-expanded={showTable}
        aria-controls={`${id}-table`}
        onClick={() => setShowTable((v) => !v)}
      >
        {showTable ? 'Hide readings table' : `Show all ${readings.length} readings as a table`}
      </button>

      {/* Rendered only when asked for: a few hundred rows aren't worth mounting by default. */}
      {showTable && (
        <div id={`${id}-table`} className={styles.tableWrap} tabIndex={0} role="region" aria-label="Logger readings">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Temperature</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => {
                const out = r.tempC > range.max || r.tempC < range.min;
                return (
                  <tr key={r.at} className={out ? styles.outRow : undefined}>
                    <td>{formatDateTime(r.at)}</td>
                    <td>{formatTemp(r.tempC)}</td>
                    <td>{out ? (r.tempC > range.max ? 'Above range' : 'Below range') : 'In range'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
});
