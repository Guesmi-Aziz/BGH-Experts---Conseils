/** "hh:mm" helpers. Invalid or empty input returns null (never throws). */
const HHMM = /^(\d{1,2}):([0-5]\d)$/;

export function parseHHMM(value) {
  if (typeof value !== 'string') return null;
  const m = value.trim().match(HHMM);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Minutes between two clock times of the same day, or null. */
export function minutesBetween(start, end) {
  const a = parseHHMM(start);
  const b = parseHHMM(end);
  return a === null || b === null ? null : b - a;
}

export const isHHMM = (value) => parseHHMM(value) !== null;

/** 75 → "1 h 15", 45 → "45 min", -195 → "−3 h 15" (for generated explanations). */
export function humanDuration(minutes, { signed = false } = {}) {
  const sign = minutes < 0 ? '−' : signed && minutes > 0 ? '+' : '';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const body = h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, '0')}`;
  return sign + body;
}

export const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : iso);
export const frTime = (hhmm) => (hhmm ? hhmm.replace(':', 'h') : hhmm);
