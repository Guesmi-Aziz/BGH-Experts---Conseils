import { CheckCircle2, Eye, Gavel, Lock } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import { AnomalyStatusBadge, DecisionBadge } from './Badges';

const FINAL = new Set(['ACCEPTED', 'REJECTED']);

export function DecisionPanel({ anomaly, decisions = [], simulated, onDecide }) {
  const isFinal = FINAL.has(anomaly.status);
  const latest = decisions[0];

  return (
    <section className={`card panel decision is-${anomaly.status}`} aria-labelledby="decision-title">
      <h2 id="decision-title" className="panel__title">
        <Gavel size={18} aria-hidden="true" /> {isFinal ? 'Décision enregistrée' : 'Votre décision'}
      </h2>

      <div className="decision__status">
        Statut actuel : <AnomalyStatusBadge status={anomaly.status} />
      </div>

      {latest && (
        <div className={`decision__last decision__last--${latest.decision}`}>
          <p className="decision__last-head">
            <DecisionBadge decision={latest.decision} />
            <span>{formatDateTime(latest.createdAt)}</span>
          </p>
          <p className="decision__label">Justification</p>
          <blockquote>« {latest.reason} »</blockquote>
          <p className="decision__by">Par {latest.user ?? 'utilisateur non communiqué'} · <span className="mono">{latest.id}</span></p>
        </div>
      )}

      {isFinal ? (
        <p className="panel__hint">
          <Lock size={14} aria-hidden="true" /> Cette anomalie est traitée. La décision est consultable dans l’historique.
        </p>
      ) : (
        <>
          {!simulated && (
            <p className="panel__hint">Conseil : lancez la simulation pour mesurer l’impact avant de décider.</p>
          )}
          <div className="decision__actions">
            <button type="button" className="btn btn--success btn--block" onClick={() => onDecide('ACCEPT')}>
              <CheckCircle2 size={18} aria-hidden="true" /> Accepter la correction
            </button>
            <button type="button" className="btn btn--review-outline btn--block" onClick={() => onDecide('REVIEW')}>
              <Eye size={18} aria-hidden="true" /> Laisser à vérifier
            </button>
          </div>
          <p className="panel__hint">Une justification vous sera demandée.</p>
        </>
      )}
    </section>
  );
}
