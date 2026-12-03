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
import { ANOMALY_STATUSES, lookup } from '../../lib/labels';
import { DetectiveHeader } from './DetectiveHeader';

export default function AnomalyPage() {
  const { resultId, anomalyId } = useParams();
  const { overview, anomaly, sources, history, refresh } = useAnomalyDetails(resultId, anomalyId);
  const simulation = useSimulation(resultId, anomalyId);
  const { submit, submitting } = useDecision(anomalyId);
  const toast = useToast();
  const [dialog, setDialog] = useState({ open: false, decision: null });
  const [submitError, setSubmitError] = useState(null);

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
        <Link to={backToOverview}>{overview.data?.result?.name ?? resultId}</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{anomalyId}</span>
      </nav>

      <section className="anomaly-hero card">
        {a ? (
          <>
            <div className="anomaly-hero__badges">
              <AnomalyTypeLabel type={a.type} />
              <SeverityBadge severity={a.severity} />
              <AnomalyStatusBadge status={a.status} />
            </div>
            <h2 className="anomaly-hero__title">
              <span className="anomaly-hero__id mono">{a.id}</span> {a.description}
            </h2>
          </>
        ) : (
          <>
            <Skeleton width="35%" height={22} />
            <Skeleton width="60%" height={28} />
          </>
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
            <SourceDataTable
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
            result={overview.data?.result}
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
