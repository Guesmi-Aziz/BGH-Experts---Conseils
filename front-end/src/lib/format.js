/**
 * The data describes a spot in Biarritz: every instant is shown in Paris time,
 * whatever the viewer's machine timezone (backend timestamps are UTC).
 */
export const TIME_ZONE = 'Europe/Paris';

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TIME_ZONE });
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});
const numberFmt = new Intl.NumberFormat('fr-FR');

const toDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDate = (value) => (toDate(value) ? dateFmt.format(toDate(value)) : null);
export const formatDateTime = (value) =>
  toDate(value) ? dateTimeFmt.format(toDate(value)) : null;
const stampFmt = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: TIME_ZONE,
});
const clockFmt = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: TIME_ZONE,
});
/** "11:25:47" — time of day to the second (Paris time). */
export const formatClock = (value) => (toDate(value) ? clockFmt.format(toDate(value)) : null);

/** Calendar dates ("2026-11-13") are days, not instants: format them in UTC so they never shift. */
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayLongFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const asDay = (date) => new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
export const formatDay = (date) => (date ? dayFmt.format(asDay(date)) : null);
export const formatDayLong = (date) => (date ? dayLongFmt.format(asDay(date)) : null);
export const formatMonth = (date) => (date ? monthFmt.format(asDay(date)) : null);

/** "1 – 30 novembre 2026" for a period inside one month, else two full dates. */
export const formatPeriod = (start, end) => {
  if (!start || !end) return null;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8, 10))} – ${formatDay(end)}`;
  return `${formatDay(start)} – ${formatDay(end)}`;
};
/** "13/11 11:25:47" — to the second, for evidence such as submission times. */
export const formatTimestamp = (value) => (toDate(value) ? stampFmt.format(toDate(value)) : null);
export const formatNumber = (value) =>
  typeof value === 'number' ? numberFmt.format(value) : value ?? '—';

/** Signed display of a difference provided by the backend (no computation). */
export const formatSigned = (value) => {
  if (typeof value !== 'number') return value ?? '—';
  if (value > 0) return `+${numberFmt.format(value)}`;
  if (value < 0) return `−${numberFmt.format(Math.abs(value))}`;
  return '0';
};

/** 75 → "1 h 15", 45 → "45 min" (minutes are the unit of durations in the API). */
export const formatDuration = (minutes, { signed = false } = {}) => {
  if (typeof minutes !== 'number') return minutes ?? '—';
  const sign = minutes < 0 ? '−' : signed && minutes > 0 ? '+' : '';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return sign + (h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, '0')}`);
};

/** Formats a backend value according to its unit ("minutes" → duration, else number). */
export const formatValue = (value, unit, { signed = false } = {}) => {
  if (unit === 'minutes') return formatDuration(value, { signed });
  return signed ? formatSigned(value) : formatNumber(value);
};

/** Caption shown after a value, using optional backend unit labels. */
export const unitLabel = (result, value) => {
  const singular = typeof value === 'number' && Math.abs(value) < 2; // French: 0 and 1 are singular
  const labels = result?.unitLabels;
  if (labels) return singular ? labels.singular : labels.plural;
  const unit = result?.unit ?? '';
  if (unit === 'minutes') return '';
  return singular && unit.endsWith('s') ? unit.slice(0, -1) : unit;
};

/** "71 h 05 dans l’eau", "+1 h 15 dans l’eau", "12 places disponibles"… */
export const withUnit = (result, value, { signed = false } = {}) => {
  const n = formatValue(value, result?.unit, { signed });
  const unit = unitLabel(result, value);
  return unit ? `${n} ${unit}` : n;
};
