import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, PartyPopper, SearchX } from 'lucide-react';
import { EmptyState, ErrorState } from '../ui/States';
import { SkeletonRows } from '../ui/Skeleton';
import { formatValue } from '../../lib/format';
import { AnomalyStatusBadge, AnomalyTypeLabel, SeverityBadge } from './Badges';

const FILTERS = [
  { key: 'all', label: 'Toutes', match: () => true },
  { key: 'open', label: 'À traiter', match: (a) => a.status === 'PENDING' || a.status === 'NEEDS_REVIEW' },
  { key: 'done', label: 'Traitées', match: (a) => a.status === 'ACCEPTED' || a.status === 'REJECTED' },
];

/** Backend-simulated impact of one anomaly's correction (not applied). */
function ImpactCell({ simulation }) {
  if (!simulation || typeof simulation.difference !== 'number') return <span className="muted">—</span>;
  return (
    <span className="impact-chip" title="Simulation — non appliquée">
      <strong>{formatValue(simulation.difference, simulation.unit ?? 'minutes', { signed: true })}</strong>
      <span>simulé</span>
    </span>
  );
}

export function AnomalyList({ resultId, anomalies, impacts, loading, error, onRetry }) {
  const [filter, setFilter] = useState('all');
  const visible = useMemo(
    () => (anomalies ?? []).filter(FILTERS.find((f) => f.key === filter).match),
    [anomalies, filter],
  );

  if (error && !anomalies) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading && !anomalies) return <SkeletonRows rows={3} columns={6} />;
  if (!anomalies?.length) {
    return (
      <EmptyState icon={PartyPopper} title="Aucune anomalie détectée">
        Les données sources respectent toutes les règles de validation.
      </EmptyState>
    );
  }

  const linkTo = (a) => `/data-detective/${encodeURIComponent(resultId)}/anomalies/${encodeURIComponent(a.id)}`;

  return (
    <div className="anomaly-list">
      <div className="segmented" role="group" aria-label="Filtrer les anomalies">
        {FILTERS.map((f) => {
          const count = anomalies.filter(f.match).length;
          return (
            <button
              key={f.key}
              type="button"
              className="segmented__btn"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className="segmented__count">{count}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={SearchX} title="Aucune anomalie dans ce filtre" />
      ) : (
        <>
          {/* Desktop: table */}
          <div className="table-wrap anomaly-table">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Anomalie</th>
                  <th scope="col">Type</th>
                  <th scope="col">Description</th>
                  <th scope="col">Sessions</th>
                  <th scope="col">Gravité</th>
                  <th scope="col">Impact</th>
                  <th scope="col">Statut</th>
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((a) => (
                  <tr key={a.id} className={`row-sev row-sev--${a.severity}`}>
                    <td className="mono strong">{a.id}</td>
                    <td><AnomalyTypeLabel type={a.type} /></td>
                    <td className="cell-desc">
                      <span>{a.description}</span>
                      {a.validationRule && <span className="cell-sub">{a.validationRule}</span>}
                    </td>
                    <td>
                      <div className="chips">
                        {a.affectedRecords?.map((r) => <code key={r} className="chip">{r}</code>)}
                      </div>
                    </td>
                    <td><SeverityBadge severity={a.severity} /></td>
                    <td><ImpactCell simulation={impacts?.[a.id]} /></td>
                    <td><AnomalyStatusBadge status={a.status} /></td>
                    <td className="cell-action">
                      <Link to={linkTo(a)} className="btn btn--ghost btn--sm" aria-label={`Inspecter l’anomalie ${a.id}`}>
                        Inspecter <ChevronRight size={16} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="anomaly-cards">
            {visible.map((a) => (
              <li key={a.id}>
                <Link to={linkTo(a)} className={`card anomaly-card row-sev row-sev--${a.severity}`}>
                  <div className="anomaly-card__top">
                    <span className="mono strong">{a.id}</span>
                    <AnomalyStatusBadge status={a.status} />
                  </div>
                  <p className="anomaly-card__desc">{a.description}</p>
                  <div className="anomaly-card__meta">
                    <AnomalyTypeLabel type={a.type} />
                    <SeverityBadge severity={a.severity} />
                    <ImpactCell simulation={impacts?.[a.id]} />
                  </div>
                  <div className="chips">
                    {a.affectedRecords?.map((r) => <code key={r} className="chip">{r}</code>)}
                  </div>
                  <span className="anomaly-card__cta">Inspecter <ChevronRight size={16} aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
