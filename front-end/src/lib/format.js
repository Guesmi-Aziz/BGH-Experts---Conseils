const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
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
export const formatNumber = (value) =>
  typeof value === 'number' ? numberFmt.format(value) : value ?? '—';

/** Signed display of a difference provided by the backend (no computation). */
export const formatSigned = (value) => {
  if (typeof value !== 'number') return value ?? '—';
  if (value > 0) return `+${numberFmt.format(value)}`;
  if (value < 0) return `−${numberFmt.format(Math.abs(value))}`;
  return '0';
};

/** "12 places disponibles" / "1 place disponible" using optional backend unit labels. */
export const unitLabel = (result, value) => {
  const labels = result?.unitLabels;
  const singular = typeof value === 'number' && Math.abs(value) < 2; // French: 0 and 1 are singular
  if (labels) return singular ? labels.singular : labels.plural;
  const unit = result?.unit ?? '';
  return singular && unit.endsWith('s') ? unit.slice(0, -1) : unit;
};

export const withUnit = (result, value, { signed = false } = {}) => {
  const n = signed ? formatSigned(value) : formatNumber(value);
  const unit = unitLabel(result, value);
  return unit ? `${n} ${unit}` : n;
};
