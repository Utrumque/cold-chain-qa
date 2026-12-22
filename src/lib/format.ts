const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

/** 95 → "1 h 35 min", 30 → "30 min", 0 → "0 min" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export const formatTemp = (celsius: number) =>
  `${celsius > 0 ? '' : celsius < 0 ? '−' : ''}${Math.abs(celsius).toFixed(1)} °C`;

/** Distance outside the allowed range: 2.34 → "2.3 °C" */
export const formatDeviation = (celsius: number) => `${celsius.toFixed(1)} °C`;

export const formatPercent = (ratio: number) =>
  Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : '—';
