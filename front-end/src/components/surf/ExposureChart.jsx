import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDayLong, formatDuration } from '../../lib/format';
import { ANOMALY_STATUSES, lookup } from '../../lib/labels';

/* Geometry (px). Two panels share the x axis: running total on top, daily activity below. */
const PAD_LEFT = 46;
const PAD_RIGHT = 74; // room for the end-of-period label
const PAD_TOP = 34; // room for the anomaly flags
const CUM_H = 188;
const GAP = 40;
const BAR_H = 58;
const AXIS_H = 24;
const HEIGHT = PAD_TOP + CUM_H + GAP + BAR_H + AXIS_H;
const BAR_BASE = PAD_TOP + CUM_H + GAP + BAR_H;

/** Status of a day's marker: the most urgent of its anomalies. */
const TONE = { PENDING: 'pending', NEEDS_REVIEW: 'review', ACCEPTED: 'accepted', REJECTED: 'rejected' };
const URGENCY = ['PENDING', 'NEEDS_REVIEW', 'REJECTED', 'ACCEPTED'];
const dayTone = (anomalies) => TONE[URGENCY.find((s) => anomalies.some((a) => a.status === s))] ?? 'pending';

/** Gridline step (minutes) giving at most ~5 lines. */
const niceStep = (max) => [60, 120, 180, 300, 600, 1200, 1800, 3000].find((s) => max / s <= 5) ?? 6000;

function barPath(x, y, w, h) {
  const r = Math.min(3, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/**
 * How the headline figure was built, day by day. `days` comes from the server
 * (same calculation rule as the headline): the top panel is their running
 * total, so it ends exactly on the result; the bottom panel shows each day's
 * minutes in the water. Days touched by an anomaly carry a flag across both
 * panels. One tab stop: arrow keys move between days, Enter opens the anomaly.
 */
export function ExposureChart({ days, resultId, total }) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef);
  const navigate = useNavigate();
  const gradId = useId();
  const liveId = useId();
  const [active, setActive] = useState(null);
  const [focused, setFocused] = useState(false);
  const [cursor, setCursor] = useState(() => Math.max(0, days.findIndex((d) => d.anomalies.length)));

  useEffect(() => {
    if (cursor >= days.length) setCursor(0);
  }, [days.length, cursor]);

  const cumulative = useMemo(() => {
    let sum = 0;
    return days.map((d) => (sum += d.minutes));
  }, [days]);
  const end = cumulative.at(-1) ?? 0;

  const plotW = Math.max(0, width - PAD_LEFT - PAD_RIGHT);
  const slot = plotW / days.length;
  const cx = (i) => PAD_LEFT + slot * i + slot / 2;

  const step = niceStep(end);
  const cumMax = Math.max(step, Math.ceil(end / step) * step);
  const yCum = (m) => PAD_TOP + CUM_H - (m / cumMax) * CUM_H;
  const cumTicks = Array.from({ length: cumMax / step + 1 }, (_, i) => i * step);

  const dayMax = Math.max(60, Math.ceil(Math.max(...days.map((d) => d.minutes)) / 60) * 60);
  const yBar = (m) => BAR_BASE - (m / dayMax) * BAR_H;
  const barW = Math.max(3, Math.min(18, slot - 5));

  const linePts = cumulative.map((m, i) => `${cx(i).toFixed(1)},${yCum(m).toFixed(1)}`);
  const line = `M${PAD_LEFT},${yCum(0)}L${linePts.join('L')}`;
  const area = `${line}L${cx(days.length - 1).toFixed(1)},${yCum(0)}L${PAD_LEFT},${yCum(0)}Z`;

  const compact = width < 560;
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
  const describe = (d, i) =>
    `${formatDayLong(d.date)} : ${d.sessions === 0 ? 'aucune session' : `${formatDuration(d.minutes)} dans l’eau, ${d.sessions} session${d.sessions > 1 ? 's' : ''}`}, cumul ${formatDuration(cumulative[i])}${d.anomalies.length ? `, ${d.anomalies.map((a) => `${a.id} ${lookup(ANOMALY_STATUSES, a.status).label}`).join(', ')}` : ''}.`;

  return (
    <figure className="chart">
      <div className="chart__plot" ref={wrapRef}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="application"
            aria-roledescription="graphique"
            aria-label={`Temps d’exposition cumulé jour par jour, jusqu’à ${formatDuration(end)}. Flèches gauche et droite pour parcourir les jours, Entrée pour ouvrir l’anomalie du jour.`}
            aria-describedby={liveId}
            tabIndex={0}
            onKeyDown={onKey}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onMouseLeave={() => setActive(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--tide)" stopOpacity="0.2" />
                <stop offset="100%" stopColor="var(--tide)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Running total */}
            {cumTicks.map((t) => (
              <g key={t}>
                <line className="chart__grid" x1={PAD_LEFT} x2={width - PAD_RIGHT} y1={yCum(t)} y2={yCum(t)} />
                <text className="chart__tick" x={PAD_LEFT - 8} y={yCum(t)} dy="0.32em" textAnchor="end">
                  {t === 0 ? '0' : `${t / 60} h`}
                </text>
              </g>
            ))}
            <path className="chart__area" d={area} fill={`url(#${gradId})`} />
            <path className="chart__line" d={line} pathLength="1" />

            {/* End of period: the headline figure (initial result) */}
            <circle className="chart__end-dot" cx={cx(days.length - 1)} cy={yCum(end)} r={4} />
            <text className="chart__end" x={cx(days.length - 1) + 10} y={yCum(end)} dy="0.32em">
              {formatDuration(end)}
            </text>
            {total !== undefined && total === end && (
              <text className="chart__end-sub" x={cx(days.length - 1) + 10} y={yCum(end) + 16} dy="0.32em">
                initial
              </text>
            )}

            {/* Daily activity */}
            <text className="chart__panel-label" x={PAD_LEFT} y={BAR_BASE - BAR_H - 14}>Minutes dans l’eau par jour</text>
            <line className="chart__baseline" x1={PAD_LEFT} x2={width - PAD_RIGHT} y1={BAR_BASE} y2={BAR_BASE} />
            <text className="chart__tick" x={PAD_LEFT - 8} y={yBar(dayMax)} dy="0.32em" textAnchor="end">{dayMax / 60} h</text>

            {days.map((d, i) => {
              const x = cx(i);
              const flagged = d.anomalies.length > 0;
              const tone = flagged ? dayTone(d.anomalies) : null;
              const dayNum = Number(d.date.slice(8));
              const top = yBar(d.minutes);
              return (
                <g
                  key={d.date}
                  className={`chart__day${shown === i ? ' is-active' : ''}${flagged ? ` is-flagged is-${tone}` : ''}`}
                  style={{ '--i': i }}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => { setCursor(i); open(d); }}
                >
                  <rect className="chart__hit" x={x - slot / 2} y={0} width={slot} height={HEIGHT} />
                  <line className="chart__hair" x1={x} x2={x} y1={PAD_TOP} y2={BAR_BASE} />
                  {d.minutes > 0 && <path className="chart__bar" d={barPath(x - barW / 2, top, barW, BAR_BASE - top)} />}
                  {flagged && (
                    <g className="chart__marker">
                      <line className="chart__marker-rule" x1={x} x2={x} y1={PAD_TOP - 8} y2={BAR_BASE} />
                      <circle className="chart__marker-dot" cx={x} cy={yCum(cumulative[i])} r={5} />
                      {compact ? (
                        <circle className="chart__flag-dot" cx={x} cy={PAD_TOP - 18} r={6} />
                      ) : (
                        <g className="chart__flag" transform={`translate(${x}, ${PAD_TOP - 18})`}>
                          <rect x={-36} y={-11} width={72} height={22} rx={11} />
                          <text textAnchor="middle" dy="0.34em">
                            {d.anomalies[0].id}{d.anomalies.length > 1 ? ` +${d.anomalies.length - 1}` : ''}
                          </text>
                        </g>
                      )}
                    </g>
                  )}
                  {shown === i && <circle className="chart__cursor" cx={x} cy={yCum(cumulative[i])} r={4.5} />}
                  {(dayNum === 1 || dayNum % 5 === 0) && (
                    <text className="chart__tick" x={x} y={BAR_BASE + 16} textAnchor="middle">{dayNum}</text>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {day && width > 0 && (
          <div
            className={`chart__tip${yCum(cumulative[shown]) < PAD_TOP + 110 ? ' is-below' : ''}`}
            style={{
              left: Math.min(Math.max(cx(shown), 110), width - 110),
              top: yCum(cumulative[shown]) < PAD_TOP + 110 ? yCum(cumulative[shown]) + 14 : yCum(cumulative[shown]) - 14,
            }}
          >
            <p className="chart__tip-date">{formatDayLong(day.date)}</p>
            <dl className="chart__tip-rows">
              <div><dt>Ce jour</dt><dd>{day.sessions === 0 ? 'Aucune session' : `${formatDuration(day.minutes)} · ${day.sessions} session${day.sessions > 1 ? 's' : ''}`}</dd></div>
              <div><dt>Cumul</dt><dd>{formatDuration(cumulative[shown])}</dd></div>
            </dl>
            {day.anomalies.map((a) => (
              <p key={a.id} className={`chart__tip-flag is-${TONE[a.status] ?? 'pending'}`}>
                <span className="mono">{a.id}</span> {lookup(ANOMALY_STATUSES, a.status).label}
              </p>
            ))}
            {day.anomalies.length > 0 && <p className="chart__tip-hint">Cliquer pour inspecter</p>}
          </div>
        )}
      </div>
      <p id={liveId} className="sr-only" aria-live="polite">
        {focused && day ? describe(day, shown) : ''}
      </p>
      <figcaption className="chart__legend">
        <span><span className="chart__key chart__key--line" aria-hidden="true" /> Cumul (règle de calcul du serveur)</span>
        <span><span className="chart__key chart__key--pending" aria-hidden="true" /> Jour avec anomalie en attente</span>
        <span><span className="chart__key chart__key--accepted" aria-hidden="true" /> Correction acceptée</span>
      </figcaption>
    </figure>
  );
}
