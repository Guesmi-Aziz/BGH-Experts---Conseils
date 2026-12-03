import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDuration } from '../../lib/format';

const PLOT_H = 168;
const AXIS_H = 26;
const PAD_LEFT = 40;
const PAD_TOP = 18; // room for the suspect-day markers
const STEP = 180; // gridline every 3 h
const RESOLVED = new Set(['ACCEPTED', 'REJECTED']);

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayLabel = (date) => dayFmt.format(new Date(`${date}T00:00:00Z`));

/** Column with a 4px rounded top, square on the baseline. */
function barPath(x, y, w, h) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/**
 * Minutes in the water per day of the period (server-computed, same rule as the
 * headline figure). Days touched by an anomaly carry a marker; one tab stop,
 * arrow keys move between days, Enter opens the anomaly.
 */
export function ExposureChart({ days, resultId }) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef);
  const navigate = useNavigate();
  const [active, setActive] = useState(null);
  const [focused, setFocused] = useState(false);
  const [cursor, setCursor] = useState(() => Math.max(0, days.findIndex((d) => d.anomalies.length)));

  useEffect(() => {
    if (cursor >= days.length) setCursor(0);
  }, [days.length, cursor]);

  const max = Math.max(STEP, Math.ceil(Math.max(...days.map((d) => d.minutes)) / STEP) * STEP);
  const plotW = Math.max(0, width - PAD_LEFT);
  const slot = plotW / days.length;
  const barW = Math.max(3, Math.min(24, slot - 4));
  const y = (m) => PAD_TOP + PLOT_H - (m / max) * PLOT_H;
  const ticks = Array.from({ length: max / STEP + 1 }, (_, i) => i * STEP);
  const shown = focused ? cursor : active;
  const day = shown != null ? days[shown] : null;

  const open = (d) => {
    const first = d?.anomalies[0];
    if (first) navigate(`/data-detective/${encodeURIComponent(resultId)}/anomalies/${encodeURIComponent(first.id)}`);
  };
  const onKey = (e) => {
    const moves = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
    if (e.key in moves) {
      e.preventDefault();
      setCursor((c) => Math.min(days.length - 1, Math.max(0, c + moves[e.key])));
    } else if (e.key === 'Enter') {
      open(days[cursor]);
    }
  };

  return (
    <figure className="tide">
      <div className="tide__plot" ref={wrapRef}>
        {width > 0 && (
          <svg
            width={width}
            height={PAD_TOP + PLOT_H + AXIS_H}
            role="application"
            aria-roledescription="graphique"
            aria-label="Minutes dans l’eau par jour. Flèches gauche et droite pour parcourir les jours, Entrée pour ouvrir l’anomalie du jour."
            aria-describedby="tide-live"
            tabIndex={0}
            onKeyDown={onKey}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onMouseLeave={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line className="tide__grid" x1={PAD_LEFT} x2={width} y1={y(t)} y2={y(t)} />
                <text className="tide__tick" x={PAD_LEFT - 8} y={y(t)} dy="0.32em" textAnchor="end">
                  {t === 0 ? '0' : `${t / 60} h`}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const cx = PAD_LEFT + slot * i + slot / 2;
              const top = y(d.minutes);
              const flagged = d.anomalies.length > 0;
              const pending = d.anomalies.some((a) => !RESOLVED.has(a.status));
              const dayNum = Number(d.date.slice(8));
              return (
                <g
                  key={d.date}
                  className={`tide__day${shown === i ? ' is-active' : ''}${flagged ? ' is-flagged' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => { setCursor(i); open(d); }}
                >
                  <rect className="tide__hit" x={cx - slot / 2} y={0} width={slot} height={PAD_TOP + PLOT_H + AXIS_H} />
                  {d.minutes > 0 && <path className="tide__bar" d={barPath(cx - barW / 2, top, barW, PAD_TOP + PLOT_H - top)} />}
                  {flagged && (
                    <circle
                      className={`tide__flag${pending ? '' : ' tide__flag--done'}`}
                      cx={cx}
                      cy={Math.min(top, PAD_TOP + PLOT_H) - 9}
                      r={5}
                    />
                  )}
                  {(dayNum === 1 || dayNum % 5 === 0) && (
                    <text className="tide__tick" x={cx} y={PAD_TOP + PLOT_H + 17} textAnchor="middle">{dayNum}</text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {day && width > 0 && (
          <div
            className="tide__tip"
            style={{ left: Math.min(Math.max(PAD_LEFT + slot * shown + slot / 2, 90), width - 90) }}
          >
            <p className="tide__tip-date">{dayLabel(day.date)}</p>
            <p>
              {day.sessions === 0
                ? 'Aucune session'
                : `${formatDuration(day.minutes)} dans l’eau, ${day.sessions} session${day.sessions > 1 ? 's' : ''}`}
            </p>
            {day.anomalies.map((a) => (
              <p key={a.id} className="tide__tip-flag">
                {a.id} {RESOLVED.has(a.status) ? 'traitée' : 'à vérifier'}
              </p>
            ))}
          </div>
        )}
      </div>
      <p id="tide-live" className="sr-only" aria-live="polite">
        {focused && day
          ? `${dayLabel(day.date)} : ${day.sessions === 0 ? 'aucune session' : `${formatDuration(day.minutes)}, ${day.sessions} sessions`}${day.anomalies.length ? `, ${day.anomalies.map((a) => a.id).join(', ')}` : ''}.`
          : ''}
      </p>
      <figcaption className="tide__caption">
        <span><span className="tide__key" aria-hidden="true" /> Session signalée, à vérifier</span>
        <span><span className="tide__key tide__key--done" aria-hidden="true" /> Anomalie traitée</span>
        <span>Survolez un jour pour le détail, cliquez pour ouvrir l’anomalie.</span>
      </figcaption>
    </figure>
  );
}
