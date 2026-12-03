import { Link } from 'react-router-dom';
import { ArrowRight, History } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import { EmptyState, ErrorState } from '../ui/States';
import { SkeletonRows } from '../ui/Skeleton';
import { AnomalyStatusBadge, DecisionBadge } from './Badges';

/** Read-only audit log of decisions, as returned by the backend. */
export function DecisionHistory({ resultId, history, loading, error, onRetry }) {
  if (error && !history) return <ErrorState error={error} onRetry={onRetry} />;
  if (loading && !history) return <SkeletonRows rows={3} columns={6} />;
  if (!history?.length) {
    return (
      <EmptyState icon={History} title="Aucune décision enregistrée pour le moment">
        Chaque décision (acceptation ou mise en vérification) apparaîtra ici avec sa justification, son
        auteur et son horodatage.
      </EmptyState>
    );
  }

  return (
    <ol className="timeline" aria-label="Historique des décisions">
      {history.map((h) => (
        <li key={h.id} className="timeline__item">
          <span className={`timeline__dot timeline__dot--${h.decision}`} aria-hidden="true" />
          <div className="card timeline__card">
            <div className="timeline__head">
              <div className="timeline__who">
                {resultId ? (
                  <Link className="mono strong link" to={`/data-detective/${encodeURIComponent(resultId)}/anomalies/${encodeURIComponent(h.anomalyId)}`}>
                    {h.anomalyId}
                  </Link>
                ) : (
                  <span className="mono strong">{h.anomalyId}</span>
                )}
                <DecisionBadge decision={h.decision} />
              </div>
              <time dateTime={h.createdAt} className="timeline__time">{formatDateTime(h.createdAt)}</time>
            </div>
            <blockquote className="timeline__reason">« {h.reason} »</blockquote>
            <div className="timeline__foot">
              <span className="status-change">
                <AnomalyStatusBadge status={h.previousStatus} />
                <ArrowRight size={14} aria-label="devient" />
                <AnomalyStatusBadge status={h.newStatus} />
              </span>
              <span className="timeline__user">Par {h.user ?? 'utilisateur non communiqué'}</span>
              <span className="timeline__id mono">{h.id}</span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
