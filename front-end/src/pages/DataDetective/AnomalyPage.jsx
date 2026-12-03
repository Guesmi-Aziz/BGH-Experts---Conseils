import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, FileSearch } from 'lucide-react';
import { useAnomalyDetails, useDecision, useSimulation } from '../../hooks/useDataDetective';
import { AnomalyInfo, ProposedCorrection, WhyDetected } from '../../components/data-detective/AnomalyDetails';
import { SourceDataTable, buildHighlights } from '../../components/data-detective/SourceDataTable';
import { SimulationComparison } from '../../components/data-detective/SimulationComparison';
import { DecisionPanel } from '../../components/data-detective/DecisionPanel';
import { DecisionDialog } from '../../components/data-detective/DecisionDialog';
import { AnomalyStatusBadge, AnomalyTypeLabel, SeverityBadge } from '../../components/data-detective/Badges';
import { ErrorState } from '../../components/ui/States';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { ReceptionTimeline } from '../../components/data-detective/ReceptionTimeline';
import { InvestigationSteps } from '../../components/data-detective/InvestigationSteps';
import { AnimatedValue } from '../../components/ui/AnimatedValue';
import { ANOMALY_STATUSES, lookup } from '../../lib/labels';
import { formatValue } from '../../lib/format';
import { DetectiveHeader } from './DetectiveHeader';

const FINAL = new Set(['ACCEPTED', 'REJECTED']);

export default function AnomalyPage() {
  const { resultId, anomalyId } = useParams();
  const { overview, anomaly, sources, history, refresh } = useAnomalyDetails(resultId, anomalyId);
  const simulation = useSimulation(resultId, anomalyId);
  const { submit, submitting } = useDecision(anomalyId);
  const toast = useToast();
  const [dialog, setDialog] = useState({ open: false, decision: null });
  const [submitError, setSubmitError] = useState(null);
  const [activeRecord, setActiveRecord] = useState(null);

  const a = anomaly.data;
  const evidence = useMemo(
    () => (sources.data?.records ?? []).filter((r) => a?.affectedRecords?.includes(r.id)),
    [sources.data, a],
  );
  const highlights = useMemo(() => (a ? buildHighlights([a]) : {}), [a]);
  const decisions = useMemo(
    () => (history.data ?? []).filter((h) => h.anomalyId === anomalyId),
    [history.data, anomalyId],
  );

  const backToOverview = `/data-detective/${encodeURIComponent(resultId)}`;
  const result = overview.data?.result;

  const decided = decisions.length > 0 || FINAL.has(a?.status);
  const simulated = Boolean(simulation.data) || a?.status === 'ACCEPTED';
  const steps = [
    { key: 'result', label: 'Résultat', state: 'done', to: '/' },
    { key: 'anomalies', label: 'Anomalies', state: 'done', to: backToOverview },
    { key: 'evidence', label: 'Preuves', state: 'done', href: '#evidence-title' },
    { key: 'simulation', label: 'Simulation', state: simulated ? 'done' : 'current', href: '#sim-title' },
    { key: 'decision', label: 'Décision', state: decided ? 'done' : simulated ? 'current' : 'todo', href: '#decision-title' },
    { key: 'history', label: 'Historique', state: decided ? 'done' : 'todo', to: `${backToOverview}?tab=history` },
  ];

  const handleSubmit = async (reason) => {
    setSubmitError(null);
    try {
      const response = await submit({ decision: dialog.decision, reason });
      setDialog((d) => ({ ...d, open: false }));
      toast.success(
        'Décision enregistrée',
        `${response?.anomalyId ?? anomalyId} — nouveau statut : ${lookup(ANOMALY_STATUSES, response?.status).label}.`,
      );
      await refresh();
    } catch (error) {
      // Keep the dialog open so the reason is not lost; nothing is marked as done.
      setSubmitError(error);
      toast.error('La décision n’a pas été enregistrée', error.message);
    }
  };

  if (anomaly.error && !a) {
    return (
      <div className="page">
        <DetectiveHeader backTo={backToOverview} backLabel="Retour aux anomalies" />
        <div className="card">
          <ErrorState
            error={anomaly.error}
            onRetry={anomaly.reload}
            title={anomaly.error.status === 404 ? 'Anomalie introuvable' : 'Impossible de charger l’anomalie'}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <DetectiveHeader backTo={backToOverview} backLabel="Retour aux anomalies" />

      <nav aria-label="Fil d’Ariane" className="breadcrumb">
        <Link to={backToOverview}>{result?.name ?? resultId}</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{anomalyId}</span>
      </nav>

      <InvestigationSteps steps={steps} />

      <section className={`anomaly-hero card sev--${a?.severity ?? 'LOW'}`}>
        <div className="anomaly-hero__main">
          {a ? (
            <>
              <div className="anomaly-hero__badges">
                <span className="anomaly-hero__id mono">{a.id}</span>
                <AnomalyTypeLabel type={a.type} />
                <SeverityBadge severity={a.severity} />
                <AnomalyStatusBadge status={a.status} />
              </div>
              <h2 className="anomaly-hero__title">{a.description}</h2>
            </>
          ) : (
            <>
              <Skeleton width="35%" height={22} />
              <Skeleton width="60%" height={28} />
            </>
          )}
        </div>
        {result && (
          <dl className="readout" aria-label="Résultat concerné">
            <div className="readout__cell">
              <dt>Résultat initial</dt>
              <dd>{formatValue(result.originalValue, result.unit)}</dd>
            </div>
            <div className={`readout__cell readout__cell--current${result.appliedCorrections?.length ? ' is-corrected' : ''}`}>
              <dt>{result.appliedCorrections?.length ? 'Résultat actuel' : 'Résultat affiché'}</dt>
              <dd aria-live="polite"><AnimatedValue value={result.currentValue ?? result.originalValue} unit={result.unit} /></dd>
              <span className="readout__note">
                {result.appliedCorrections?.length
                  ? `après ${result.appliedCorrections.join(', ')}`
                  : 'aucune correction appliquée'}
              </span>
            </div>
          </dl>
        )}
      </section>

      <div className="detail-grid">
        <div className="detail-main">
          {a ? <WhyDetected anomaly={a} /> : <div className="card panel"><SkeletonRows rows={2} columns={2} /></div>}

          <section className="card panel" aria-labelledby="evidence-title">
            <h2 id="evidence-title" className="panel__title">
              <FileSearch size={18} aria-hidden="true" /> Preuves — données sources
            </h2>
            <p className="panel__subtitle">
              Sessions d’origine concernées, telles que reçues, sans aucune modification. Les valeurs suspectes sont surlignées.
            </p>
            {a && evidence.length > 1 && (
              <ReceptionTimeline
                anomaly={a}
                records={evidence}
                fields={sources.data?.fields}
                activeId={activeRecord}
                onActive={setActiveRecord}
              />
            )}
            <SourceDataTable
              activeId={activeRecord}
              records={sources.data && a ? evidence : undefined}
              fields={sources.data?.fields}
              highlights={highlights}
              loading={sources.loading || anomaly.loading}
              error={sources.error}
              onRetry={sources.reload}
              caption={`Sessions concernées par ${anomalyId}`}
            />
            {a?.originalData && (
              <details className="raw">
                <summary>Données d’origine transmises par le contrôle</summary>
                <pre>{JSON.stringify(a.originalData, null, 2)}</pre>
              </details>
            )}
          </section>

          <SimulationComparison
            result={result}
            simulation={simulation.data}
            loading={simulation.loading}
            error={simulation.error}
            onRun={simulation.run}
            accepted={a?.status === 'ACCEPTED'}
          />
        </div>

        <aside className="detail-side">
          {a ? (
            <>
              <DecisionPanel
                anomaly={a}
                decisions={decisions}
                simulated={Boolean(simulation.data)}
                onDecide={(decision) => {
                  setSubmitError(null);
                  setDialog({ open: true, decision });
                }}
              />
              <ProposedCorrection correction={a.proposedCorrection} />
              <AnomalyInfo anomaly={a} />
            </>
          ) : (
            <div className="card panel"><SkeletonRows rows={4} columns={2} /></div>
          )}
        </aside>
      </div>

      <DecisionDialog
        open={dialog.open}
        decision={dialog.decision}
        anomalyId={anomalyId}
        submitting={submitting}
        submitError={submitError}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
