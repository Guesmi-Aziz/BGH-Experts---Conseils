import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarRange, Clock3, MapPin, SearchCheck } from 'lucide-react';
import { useAnomalyImpacts, useResultOverview } from '../../hooks/useDataDetective';
import { useAsync } from '../../hooks/useAsync';
import { dataDetectiveApi, isMockApi } from '../../services/dataDetectiveApi';
import { sessionsApi } from '../../services/sessionsApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';
import { formatDateTime, formatPeriod, unitLabel } from '../../lib/format';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Skeleton';
import { AnimatedValue } from '../../components/ui/AnimatedValue';
import { VerificationStatus } from '../../components/data-detective/VerificationStatus';
import { ExposureChart } from '../../components/surf/ExposureChart';
import { TrustPanel } from '../../components/dashboard/TrustPanel';
import { KpiStrip } from '../../components/dashboard/KpiStrip';
import { AnomalyPreview } from '../../components/dashboard/AnomalyPreview';
import { SourceTransparency } from '../../components/dashboard/SourceTransparency';

/**
 * Surfrider dashboard: the published figure, why it cannot be trusted yet,
 * how it was built, which anomalies affect it, and where the data comes from.
 * Every value comes from the API (or its exported snapshot in demo mode).
 */
export default function DashboardPage() {
  const overview = useResultOverview(RESULT_ID);
  const anomalies = useAsync(() => dataDetectiveApi.getAnomalies(RESULT_ID).then((r) => r.anomalies ?? []), []);
  const sources = useAsync(() => dataDetectiveApi.getSources(RESULT_ID).then((r) => r.records ?? []), []);
  const spots = useAsync(() => sessionsApi.getSpots(), []);
  const impacts = useAnomalyImpacts(RESULT_ID, anomalies.data);

  const { data, error, reload } = overview;
  const result = data?.result;
  const statistics = data?.statistics;
  const spot = spots.data?.spots?.find((s) => s.name === result?.spot);
  const surferCount = useMemo(
    () => (sources.data ? new Set(sources.data.map((r) => r.waterman).filter(Boolean)).size : undefined),
    [sources.data],
  );
  const corrected = result?.appliedCorrections?.length > 0 && result.currentValue !== result.originalValue;
  const detectiveHref = `/data-detective/${encodeURIComponent(RESULT_ID)}`;

  if (error && !data) {
    return <div className="page"><div className="card"><ErrorState error={error} onRetry={reload} /></div></div>;
  }

  return (
    <div className="page page--dashboard">
      {/* A. Context header + B. headline figure + D. reliability */}
      <section className="band" aria-labelledby="dash-title" aria-busy={!result}>
        <div className="band__inner">
          <header className="band__head reveal" style={{ '--i': 0 }}>
            <div className="band__context">
              <h1 id="dash-title" className="band__place">
                <MapPin size={16} aria-hidden="true" />
                {result ? <>{result.spotLabel}{spot?.commune ? `, ${spot.commune}` : ''}</> : <Skeleton width={220} height={20} />}
              </h1>
              <ul className="band__meta">
                <li><CalendarRange size={14} aria-hidden="true" /> {result ? formatPeriod(result.periodStart, result.periodEnd) : '…'}</li>
                {result?.calculatedAt && (
                  <li><Clock3 size={14} aria-hidden="true" /> Dernière session reçue le {formatDateTime(result.calculatedAt)}</li>
                )}
              </ul>
            </div>
            <div className="band__actions">
              {result && <VerificationStatus result={result} statistics={statistics} size="lg" />}
              <Link to={detectiveHref} className="btn btn--foam btn--lg">
                <SearchCheck size={18} aria-hidden="true" /> Vérifier ce résultat
              </Link>
            </div>
          </header>

          <div className="band__grid">
            <div className="hero reveal" style={{ '--i': 1 }}>
              <p className="eyebrow eyebrow--dark">{result?.name ?? 'Temps d’exposition cumulé'}</p>
              {result ? (
                <p className="hero__figure">
                  <span className="hero__value">
                    <AnimatedValue value={result.originalValue} unit={result.unit} />
                  </span>
                  <span className="hero__unit">{unitLabel(result, result.originalValue)}</span>
                </p>
              ) : (
                <Skeleton width="60%" height={110} />
              )}
              {result && (
                <p className="hero__caveat">
                  <span className="hero__tag">Résultat initial</span>
                  Somme brute des sessions reçues, avant contrôle de cohérence.
                </p>
              )}
              {corrected && (
                <div className="hero__corrected" role="status">
                  <span className="hero__corrected-label">
                    Après {result.appliedCorrections.length} correction{result.appliedCorrections.length > 1 ? 's acceptées' : ' acceptée'}
                  </span>
                  <AnimatedValue className="hero__corrected-value" value={result.currentValue} unit={result.unit} />
                  <span className="hero__corrected-note">Le résultat initial reste affiché et consultable.</span>
                </div>
              )}
              <div className="hero__cta">
                <Link to={`${detectiveHref}?tab=sources`} className="hero__link">
                  Voir les {statistics?.totalRecords ?? ''} sessions sources <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="reveal" style={{ '--i': 2 }}>
              <TrustPanel result={result} statistics={statistics} anomalies={anomalies.data} detectiveHref={detectiveHref} />
            </div>
          </div>
        </div>
      </section>

      <div className="reveal" style={{ '--i': 3 }}>
        <KpiStrip result={result} statistics={statistics} surferCount={surferCount} />
      </div>

      {/* C. How the figure was built */}
      <section className="card section reveal" style={{ '--i': 4 }} aria-labelledby="chart-title">
        <header className="section__head">
          <div>
            <h2 id="chart-title" className="section__title">Comment le chiffre s’est construit</h2>
            <p className="section__sub">
              Cumul jour par jour du temps passé dans l’eau. Les repères signalent les jours où une session est suspecte.
            </p>
          </div>
        </header>
        {result?.daily?.length > 0 ? (
          <ExposureChart days={result.daily} resultId={result.id} total={result.originalValue} />
        ) : (
          <Skeleton height={300} radius={8} />
        )}
      </section>

      {/* E. Anomalies + F. provenance */}
      <div className="dash-split reveal" style={{ '--i': 5 }}>
        <AnomalyPreview
          resultId={RESULT_ID}
          anomalies={anomalies.data}
          impacts={impacts}
          loading={anomalies.loading}
          error={anomalies.error}
          onRetry={anomalies.reload}
        />
        <SourceTransparency
          result={result}
          spot={spot}
          totalRecords={statistics?.totalRecords}
          surferCount={surferCount}
          isMock={isMockApi}
        />
      </div>
    </div>
  );
}
