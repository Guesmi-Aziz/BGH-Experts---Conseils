import { Equal, WifiOff } from 'lucide-react';
import { formatClock, formatDate } from '../../lib/format';
import { RECORD_FIELDS } from '../../lib/labels';

const seconds = (a, b) => Math.round((new Date(b) - new Date(a)) / 1000);
const gapLabel = (s) => (s < 60 ? `+${s} s` : s < 3600 ? `+${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `+${Math.round(s / 3600)} h`);

/**
 * When an anomaly involves several records, shows them in the order the
 * server received them (Paris time, to the second), the gap between
 * receptions, and which highlighted fields are identical across copies.
 * Purely a visual reading of the source records: nothing is recomputed.
 */
export function ReceptionTimeline({ anomaly, records, fields, activeId, onActive }) {
  const received = records
    .filter((r) => r.submittedAt)
    .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  if (received.length < 2) return null;

  const duplicate = anomaly.type === 'DUPLICATE';
  const fieldOf = (key) => fields?.find((f) => f.key === key);
  const labelOf = (key) => fieldOf(key)?.label ?? RECORD_FIELDS[key] ?? key;
  const show = (key, value) => {
    const type = fieldOf(key)?.type;
    if (type === 'date') return formatDate(value) ?? String(value);
    if (type === 'time') return String(value).replace(':', 'h');
    return String(value);
  };
  const same = (anomaly.highlightedFields ?? [])
    .filter((k) => k !== 'submittedAt')
    .filter((k) => received.every((r) => String(r[k]) === String(received[0][k])));

  return (
    <div className="reception">
      <p className="reception__title">Chronologie de réception</p>
      <ol className="reception__track">
        {received.map((r, i) => (
          <li
            key={r.id}
            className={`reception__node${i > 0 && duplicate ? ' is-copy' : ''}${activeId === r.id ? ' is-active' : ''}`}
            onMouseEnter={() => onActive?.(r.id)}
            onMouseLeave={() => onActive?.(null)}
          >
            {i > 0 && (
              <span className="reception__gap" aria-label={`${gapLabel(seconds(received[i - 1].submittedAt, r.submittedAt))} plus tard`}>
                {gapLabel(seconds(received[i - 1].submittedAt, r.submittedAt))}
              </span>
            )}
            <button
              type="button"
              className="reception__point"
              onFocus={() => onActive?.(r.id)}
              onBlur={() => onActive?.(null)}
              aria-label={`${r.id}, reçue à ${formatClock(r.submittedAt)}`}
            >
              <time dateTime={r.submittedAt} className="reception__time">{formatClock(r.submittedAt)}</time>
              <span className="reception__id mono">{r.id}</span>
              <span className="reception__role">
                {i === 0 ? 'Première réception' : duplicate ? 'Réception en double' : 'Réception suivante'}
              </span>
              <span className="reception__day">{formatDate(r.submittedAt)}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="reception__facts">
        {same.map((k) => (
          <span key={k} className="fact">
            <Equal size={13} aria-hidden="true" /> {labelOf(k)} identique
            <span className="fact__val">{show(k, received[0][k])}</span>
          </span>
        ))}
        {duplicate && (
          <span className="fact fact--hypothesis">
            <WifiOff size={13} aria-hidden="true" /> Hypothèse : renvoi automatique après perte de réseau
          </span>
        )}
      </div>
    </div>
  );
}
