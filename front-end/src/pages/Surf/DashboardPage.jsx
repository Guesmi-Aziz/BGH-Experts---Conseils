import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, Info, MapPin, SearchCheck, ShieldQuestion } from 'lucide-react';
import { useResultOverview } from '../../hooks/useDataDetective';
import { useAsync } from '../../hooks/useAsync';
import { sessionsApi } from '../../services/sessionsApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';
import { formatDate, formatDateTime, formatValue, unitLabel } from '../../lib/format';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Skeleton';
import { Badge } from '../../components/ui/Badge';
import { VerificationStatus } from '../../components/data-detective/VerificationStatus';

/** Surfrider dashboard of the surf app: the displayed result that Data Detective verifies. */
export default function DashboardPage() {
  const { data, loading, error, reload } = useResultOverview(RESULT_ID);
  const spots = useAsync(() => sessionsApi.getSpots(), []);
  const result = data?.result;
  const statistics = data?.statistics;
  const spot = spots.data?.spots?.find((s) => s.name === result?.spot);
  const corrected = result && result.appliedCorrections?.length > 0 && result.currentValue !== result.originalValue;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow"><MapPin size={14} aria-hidden="true" /> {result ? `${result.spotLabel} · du ${formatDate(result.periodStart)} au ${formatDate(result.periodEnd)}` : 'Chargement…'}</p>
          <h1 className="page-title">Tableau de bord Surfrider</h1>
          <p className="page-subtitle">Exposition des surfeur·euse·s au milieu, à partir des sessions remontées par l’application.</p>
        </div>
      </header>

      {error && !data ? (
        <div className="card"><ErrorState error={error} onRetry={reload} /></div>
      ) : (
        <div className="dashboard-grid">
          <article className="card result-card" aria-busy={loading && !data}>
            <div className="result-card__head">
              <p className="eyebrow">Résultat affiché</p>
              {result ? <VerificationStatus result={result} statistics={statistics} /> : <Skeleton width={90} height={22} radius={99} />}
            </div>
            {result ? (
              <>
                <h2 className="result-card__title">{result.name}</h2>
                <p className="result-card__value">
                  {formatValue(result.originalValue, result.unit)}
                  <span>{unitLabel(result, result.originalValue)}</span>
                </p>
                <p className="result-card__desc">{result.description}</p>
                {result.calculationRule && <p className="formula formula--sm">{result.calculationRule}</p>}
                {corrected && (
                  <p className="result-card__corrected">
                    Après {result.appliedCorrections.length} correction{result.appliedCorrections.length > 1 ? 's' : ''} acceptée{result.appliedCorrections.length > 1 ? 's' : ''} :{' '}
                    <strong>{formatValue(result.currentValue, result.unit)}</strong> (recalculé par le serveur)
                  </p>
                )}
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
                {result.calculatedAt && <p className="muted small">Dernière session reçue : {formatDateTime(result.calculatedAt)}</p>}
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
            {(result?.inputs ?? [null, null, null]).map((input, i) => (
              <div className="card kpi" key={input?.label ?? i}>
                <p className="kpi__label">{input ? input.label : <Skeleton width="60%" />}</p>
                <p className="kpi__value">{input ? formatValue(input.value, input.unit) : <Skeleton width={50} height={28} />}</p>
              </div>
            ))}
            {spot && (
              <div className="card spot-card">
                <p className="kpi__label"><Droplets size={14} aria-hidden="true" /> Classement officiel des eaux de baignade</p>
                <p className="spot-card__line">
                  {spot.label} <Badge tone="success">{spot.officialQuality}</Badge>
                </p>
                <p className="spot-card__note">
                  <Info size={14} aria-hidden="true" />
                  Classement fondé sur les prélèvements de la saison estivale : aucune surveillance officielle en
                  novembre, alors que les surfeur·euse·s sont dans l’eau toute l’année.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
