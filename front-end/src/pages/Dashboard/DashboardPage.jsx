import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, SearchCheck, ShieldQuestion } from 'lucide-react';
import { useResultOverview } from '../../hooks/useDataDetective';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';
import { formatDateTime, formatNumber, unitLabel } from '../../lib/format';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Skeleton';
import { VerificationStatus } from '../../components/data-detective/VerificationStatus';

export default function DashboardPage() {
  const { data, loading, error, reload } = useResultOverview(RESULT_ID);
  const result = data?.result;
  const statistics = data?.statistics;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow"><CalendarDays size={14} aria-hidden="true" /> Événement · 3 – 9 décembre 2026</p>
          <h1 className="page-title">Tableau de bord des réservations</h1>
          <p className="page-subtitle">Suivi en temps réel de la capacité et des réservations confirmées.</p>
        </div>
      </header>

      {error && !data ? (
        <div className="card"><ErrorState error={error} onRetry={reload} /></div>
      ) : (
        <div className="dashboard-grid">
          <article className="card result-card" aria-busy={loading && !data}>
            <div className="result-card__head">
              <p className="eyebrow">Résultat calculé</p>
              {result ? <VerificationStatus result={result} statistics={statistics} /> : <Skeleton width={90} height={22} radius={99} />}
            </div>
            {result ? (
              <>
                <h2 className="result-card__title">{result.name}</h2>
                <p className="result-card__value">
                  {formatNumber(result.originalValue)}
                  <span>{unitLabel(result, result.originalValue)}</span>
                </p>
                <p className="result-card__desc">{result.description}</p>
                {result.calculationRule && <p className="formula formula--sm">{result.calculationRule}</p>}
                <div className="result-card__foot">
                  {statistics && statistics.pending > 0 ? (
                    <p className="result-card__alert">
                      <ShieldQuestion size={18} aria-hidden="true" />
                      <span>
                        <strong>{statistics.pending} anomalie{statistics.pending > 1 ? 's' : ''}</strong> en attente
                        de décision sur {statistics.anomalies} détectée{statistics.anomalies > 1 ? 's' : ''}
                      </span>
                    </p>
                  ) : statistics ? (
                    <p className="result-card__ok">Aucune anomalie en attente.</p>
                  ) : null}
                  <Link to={`/data-detective/${encodeURIComponent(result.id)}`} className="btn btn--primary btn--lg">
                    <SearchCheck size={18} aria-hidden="true" /> Vérifier ce résultat <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </div>
                {result.calculatedAt && <p className="muted small">Dernier calcul : {formatDateTime(result.calculatedAt)}</p>}
              </>
            ) : (
              <>
                <Skeleton width="50%" height={22} />
                <Skeleton width="35%" height={56} />
                <Skeleton width="90%" />
                <Skeleton width="45%" height={44} radius={10} />
              </>
            )}
          </article>

          <div className="dashboard-side">
            {(result?.inputs ?? [null, null]).map((input, i) => (
              <div className="card kpi" key={input?.label ?? i}>
                <p className="kpi__label">{input ? input.label : <Skeleton width="60%" />}</p>
                <p className="kpi__value">{input ? formatNumber(input.value) : <Skeleton width={50} height={28} />}</p>
              </div>
            ))}
            <div className="card promo">
              <span className="promo__icon" aria-hidden="true"><SearchCheck size={20} /></span>
              <p className="promo__title">Pouvez-vous faire confiance à ce chiffre ?</p>
              <p className="promo__text">
                Data Detective retrace l’origine du résultat, signale les doublons, données manquantes ou
                incohérentes, et vous laisse décider en toute transparence.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
