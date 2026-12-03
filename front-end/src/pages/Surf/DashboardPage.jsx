import { Link } from 'react-router-dom';
import { Droplets, SearchCheck, ShieldQuestion } from 'lucide-react';
import { useResultOverview } from '../../hooks/useDataDetective';
import { useAsync } from '../../hooks/useAsync';
import { sessionsApi } from '../../services/sessionsApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';
import { formatDateTime, formatValue, unitLabel } from '../../lib/format';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Skeleton';
import { Badge } from '../../components/ui/Badge';
import { VerificationStatus } from '../../components/data-detective/VerificationStatus';
import { ExposureChart } from '../../components/surf/ExposureChart';

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const periodLabel = (result) => monthFmt.format(new Date(`${result.periodStart}T00:00:00Z`));

/** Surfrider dashboard of the surf app: the displayed result that Data Detective verifies. */
export default function DashboardPage() {
  const { data, loading, error, reload } = useResultOverview(RESULT_ID);
  const spots = useAsync(() => sessionsApi.getSpots(), []);
  const result = data?.result;
  const statistics = data?.statistics;
  const spot = spots.data?.spots?.find((s) => s.name === result?.spot);
  const corrected = result && result.appliedCorrections?.length > 0 && result.currentValue !== result.originalValue;
  const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

  if (error && !data) {
    return <div className="page"><div className="card"><ErrorState error={error} onRetry={reload} /></div></div>;
  }

  return (
    <div className="page page--dashboard">
      <section className="swell" aria-labelledby="dash-title" aria-busy={loading && !data}>
        <div className="swell__inner">
          <div className="swell__head">
            <div>
              <h1 id="dash-title" className="swell__place">
                {result ? <>{result.spotLabel}, {periodLabel(result)}</> : <Skeleton width={260} height={22} />}
              </h1>
              <p className="swell__name">{result ? result.name : <Skeleton width={180} />}</p>
            </div>
            {result && <VerificationStatus result={result} statistics={statistics} />}
          </div>

          {result ? (
            <>
              <p className="swell__figure">
                <span className="swell__value">{formatValue(result.originalValue, result.unit)}</span>
                <span className="swell__unit">{unitLabel(result, result.originalValue)}</span>
              </p>
              {corrected && (
                <p className="swell__corrected">
                  Après {result.appliedCorrections.length} correction{result.appliedCorrections.length > 1 ? 's acceptées' : ' acceptée'} :{' '}
                  <strong>{formatValue(result.currentValue, result.unit)}</strong>, une fois les corrections appliquées.
                  Le chiffre ci-dessus reste le résultat initial.
                </p>
              )}
              <div className="swell__actions">
                <Link to={`/data-detective/${encodeURIComponent(result.id)}`} className="btn btn--foam btn--lg">
                  <SearchCheck size={18} aria-hidden="true" /> Vérifier ce résultat
                </Link>
                {statistics && statistics.pending > 0 ? (
                  <p className="swell__alert">
                    <ShieldQuestion size={18} aria-hidden="true" />
                    {plural(statistics.pending, 'anomalie')} en attente de décision sur {statistics.anomalies}
                  </p>
                ) : statistics ? (
                  <p className="swell__alert swell__alert--ok">Toutes les anomalies ont été traitées.</p>
                ) : null}
              </div>
              {result.daily?.length > 0 && <ExposureChart days={result.daily} resultId={result.id} />}
            </>
          ) : (
            <Skeleton width="40%" height={96} />
          )}
        </div>
      </section>

      <div className="dash-below">
        <section className="facts" aria-label="Détail du calcul">
          <dl className="ledger">
            {(result?.inputs ?? [null, null, null]).map((input, i) => (
              <div className="ledger__cell" key={input?.label ?? i}>
                <dt>{input ? input.label : <Skeleton width="60%" />}</dt>
                <dd>{input ? formatValue(input.value, input.unit) : <Skeleton width={50} height={26} />}</dd>
              </div>
            ))}
          </dl>
          {result?.calculationRule && (
            <div className="method">
              <h2 className="method__title">Comment ce chiffre est calculé</h2>
              <p className="formula">{result.calculationRule}</p>
              {result.calculatedAt && (
                <p className="muted small">
                  Dernière session reçue le {formatDateTime(result.calculatedAt)}.{' '}
                  <Link className="link" to={`/data-detective/${encodeURIComponent(result.id)}?tab=sources`}>Voir les sessions</Link>
                </p>
              )}
            </div>
          )}
        </section>

        {spot && (
          <aside className="water" aria-labelledby="water-title">
            <h2 id="water-title" className="water__title"><Droplets size={16} aria-hidden="true" /> Qualité officielle de l’eau</h2>
            <p className="water__line">{spot.label} <Badge tone="success">{spot.officialQuality}</Badge></p>
            <p className="water__note">
              Ce classement repose sur les prélèvements de la saison estivale. Il n’y a aucune surveillance officielle
              en novembre, alors que les surfeur·euse·s sont dans l’eau toute l’année.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
