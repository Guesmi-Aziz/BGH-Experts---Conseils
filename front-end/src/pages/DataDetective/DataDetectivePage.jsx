import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Database, History, SearchCheck } from 'lucide-react';
import { useAnomalyImpacts, useDataDetective } from '../../hooks/useDataDetective';
import { InvestigationSteps } from '../../components/data-detective/InvestigationSteps';
import { ResultSummary } from '../../components/data-detective/ResultSummary';
import { StatisticsCards } from '../../components/data-detective/StatisticsCards';
import { AnomalyList } from '../../components/data-detective/AnomalyList';
import { SourceDataTable, buildHighlights } from '../../components/data-detective/SourceDataTable';
import { DecisionHistory } from '../../components/data-detective/DecisionHistory';
import { ErrorState } from '../../components/ui/States';
import { DetectiveHeader } from './DetectiveHeader';

const TABS = [
  { key: 'anomalies', label: 'Anomalies', icon: SearchCheck },
  { key: 'sources', label: 'Données sources', icon: Database },
  { key: 'history', label: 'Historique des décisions', icon: History },
];

export default function DataDetectivePage() {
  const { resultId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'anomalies';
  const { overview, anomalies, sources, history } = useDataDetective(resultId);
  const highlights = useMemo(() => buildHighlights(anomalies.data), [anomalies.data]);
  const impacts = useAnomalyImpacts(resultId, anomalies.data);
  const hasHistory = history.data?.length > 0;
  const steps = [
    { key: 'result', label: 'Résultat', state: 'done', to: '/' },
    { key: 'anomalies', label: 'Anomalies', state: 'current' },
    { key: 'evidence', label: 'Preuves', state: 'todo' },
    { key: 'simulation', label: 'Simulation', state: 'todo' },
    { key: 'decision', label: 'Décision', state: hasHistory ? 'done' : 'todo' },
    { key: 'history', label: 'Historique', state: hasHistory ? 'done' : 'todo', to: '?tab=history' },
  ];

  const counts = {
    anomalies: anomalies.data?.length,
    sources: sources.data?.records.length,
    history: history.data?.length,
  };

  const selectTab = (key) => setParams(key === 'anomalies' ? {} : { tab: key }, { replace: true });
  const onTabKey = (event, index) => {
    const dir = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    const next = TABS[(index + dir + TABS.length) % TABS.length];
    selectTab(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  };

  return (
    <div className="page">
      <DetectiveHeader />
      <InvestigationSteps steps={steps} />

      {overview.error && !overview.data ? (
        <div className="card"><ErrorState error={overview.error} onRetry={overview.reload} /></div>
      ) : (
        <>
          <ResultSummary result={overview.data?.result} statistics={overview.data?.statistics} loading={overview.loading} />
          <StatisticsCards statistics={overview.data?.statistics} loading={overview.loading} />
        </>
      )}

      <section className="card tabs-card">
        <div className="tabs" role="tablist" aria-label="Sections de vérification">
          {TABS.map(({ key, label, icon: Icon }, i) => (
            <button
              key={key}
              id={`tab-${key}`}
              role="tab"
              type="button"
              className="tabs__tab"
              aria-selected={tab === key}
              aria-controls={`panel-${key}`}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => selectTab(key)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
              {counts[key] !== undefined && <span className="tabs__count">{counts[key]}</span>}
            </button>
          ))}
        </div>

        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="tabs__panel">
          {tab === 'anomalies' && (
            <>
              <p className="section-intro">
                Anomalies détectées par les règles de contrôle sur les sessions ayant servi au calcul.
                Sélectionnez-en une pour voir les preuves, simuler la correction et décider.
              </p>
              <AnomalyList
                resultId={resultId}
                anomalies={anomalies.data}
                impacts={impacts.data}
                loading={anomalies.loading}
                error={anomalies.error}
                onRetry={anomalies.reload}
              />
            </>
          )}
          {tab === 'sources' && (
            <>
              <p className="section-intro">
                Sessions de surf d’origine, telles qu’elles ont été reçues et utilisées pour le calcul. Elles ne
                sont jamais modifiées ici : les sessions suspectes sont simplement surlignées.
              </p>
              <SourceDataTable
                records={sources.data?.records}
                fields={sources.data?.fields}
                highlights={highlights}
                loading={sources.loading}
                error={sources.error}
                onRetry={sources.reload}
                searchable
                allowFilter
                caption="Sessions sources"
              />
            </>
          )}
          {tab === 'history' && (
            <>
              <p className="section-intro">
                Journal en lecture seule de toutes les décisions prises sur les anomalies de ce résultat.
              </p>
              <DecisionHistory
                resultId={resultId}
                history={history.data}
                loading={history.loading}
                error={history.error}
                onRetry={history.reload}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
