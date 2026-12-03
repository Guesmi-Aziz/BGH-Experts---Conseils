import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, PartyPopper } from 'lucide-react';
import { formatValue } from '../../lib/format';
import { SEVERITIES, lookup } from '../../lib/labels';
import { AnomalyStatusBadge, AnomalyTypeLabel } from '../data-detective/Badges';
import { EmptyState, ErrorState } from '../ui/States';
import { SkeletonRows } from '../ui/Skeleton';

const OPEN = new Set(['PENDING', 'NEEDS_REVIEW']);
/** Open anomalies first, then by severity, then by id (ANOM-001 leads). */
const order = (a, b) =>
  Number(OPEN.has(b.status)) - Number(OPEN.has(a.status)) ||
  lookup(SEVERITIES, b.severity).rank - lookup(SEVERITIES, a.severity).rank ||
  a.id.localeCompare(b.id);

function Impact({ simulation, loading }) {
  if (loading) return <span className="impact-chip impact-chip--loading">Calcul…</span>;
  if (!simulation || typeof simulation.difference !== 'number') return <span className="impact-chip">—</span>;
  return (
    <span className="impact-chip" title="Simulation — non appliquée">
      <strong>{formatValue(simulation.difference, simulation.unit ?? 'minutes', { signed: true })}</strong>
      <span>simulé</span>
    </span>
  );
}

function Row({ anomaly: a, href, simulation, impactLoading }) {
  const [open, setOpen] = useState(false);
  const panelId = `anom-${a.id}-rule`;
  return (
    <li className={`aprev sev--${a.severity}${OPEN.has(a.status) ? '' : ' is-done'}`}>
      <div className="aprev__main">
        <div className="aprev__id">
          <span className="mono">{a.id}</span>
          <AnomalyTypeLabel type={a.type} />
          <AnomalyStatusBadge status={a.status} />
        </div>
        <p className="aprev__desc">{a.description}</p>
        <div className="aprev__sessions">
          {a.affectedRecords?.map((r) => <code key={r} className="chip">{r}</code>)}
        </div>
      </div>
      <div className="aprev__impact">
        <span className="aprev__label">Impact</span>
        <Impact simulation={simulation} loading={impactLoading} />
      </div>
      <div className="aprev__actions">
        {a.validationRule && (
          <button
            type="button"
            className="icon-btn aprev__toggle"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`${open ? 'Masquer' : 'Afficher'} la règle de ${a.id}`}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        )}
        <Link to={href} className="btn btn--secondary btn--sm" aria-label={`Inspecter l’anomalie ${a.id}`}>
          Inspecter <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {a.validationRule && (
        <div id={panelId} className={`expand${open ? ' is-open' : ''}`} inert={!open}>
          <div className="expand__inner">
            <p className="aprev__rule"><span>Règle enfreinte</span>{a.validationRule}</p>
          </div>
        </div>
      )}
    </li>
  );
}

/** The most important anomalies of the result, with their simulated impact. */
export function AnomalyPreview({ resultId, anomalies, impacts, loading, error, onRetry }) {
  const base = `/data-detective/${encodeURIComponent(resultId)}`;
  let body;
  if (error && !anomalies) body = <ErrorState error={error} onRetry={onRetry} />;
  else if (loading && !anomalies) body = <SkeletonRows rows={3} columns={4} />;
  else if (!anomalies?.length) {
    body = (
      <EmptyState icon={PartyPopper} title="Aucune anomalie détectée">
        Les sessions sources respectent toutes les règles de validation.
      </EmptyState>
    );
  } else {
    body = (
      <ol className="aprev-list">
        {[...anomalies].sort(order).slice(0, 4).map((a) => (
          <Row
            key={a.id}
            anomaly={a}
            href={`${base}/anomalies/${encodeURIComponent(a.id)}`}
            simulation={impacts.data?.[a.id]}
            impactLoading={impacts.loading && !impacts.data}
          />
        ))}
      </ol>
    );
  }

  return (
    <section className="card section" aria-labelledby="aprev-title">
      <header className="section__head">
        <div>
          <h2 id="aprev-title" className="section__title">Anomalies à examiner</h2>
          <p className="section__sub">
            Impact estimé par simulation, anomalie par anomalie — rien n’est appliqué sans décision.
          </p>
        </div>
        <Link to={base} className="link small">Tout voir</Link>
      </header>
      {body}
    </section>
  );
}
