import { useCallback, useState } from 'react';
import { dataDetectiveApi } from '../services/dataDetectiveApi';
import { useAsync } from './useAsync';

/** Overview + statistics for a result. */
export function useResultOverview(resultId) {
  return useAsync(() => dataDetectiveApi.getOverview(resultId), [resultId]);
}

/** Everything the Data Detective overview page needs, each with its own state. */
export function useDataDetective(resultId) {
  const overview = useResultOverview(resultId);
  const anomalies = useAsync(
    () => dataDetectiveApi.getAnomalies(resultId).then((r) => r.anomalies ?? []),
    [resultId],
  );
  const sources = useAsync(
    () => dataDetectiveApi.getSources(resultId).then((r) => r.records ?? []),
    [resultId],
  );
  const history = useAsync(
    () => dataDetectiveApi.getHistory(resultId).then((r) => r.history ?? []),
    [resultId],
  );

  const { reload: reloadOverview } = overview;
  const { reload: reloadAnomalies } = anomalies;
  const { reload: reloadHistory } = history;
  const refresh = useCallback(
    () => Promise.all([reloadOverview(), reloadAnomalies(), reloadHistory()]),
    [reloadOverview, reloadAnomalies, reloadHistory],
  );

  return { overview, anomalies, sources, history, refresh };
}

/** Anomaly detail page: detail, source evidence and the result context. */
export function useAnomalyDetails(resultId, anomalyId) {
  const overview = useResultOverview(resultId);
  const anomaly = useAsync(() => dataDetectiveApi.getAnomaly(anomalyId), [anomalyId]);
  const sources = useAsync(
    () => dataDetectiveApi.getSources(resultId).then((r) => r.records ?? []),
    [resultId],
  );
  const history = useAsync(
    () => dataDetectiveApi.getHistory(resultId).then((r) => r.history ?? []),
    [resultId],
  );

  const { reload: reloadOverview } = overview;
  const { reload: reloadAnomaly } = anomaly;
  const { reload: reloadHistory } = history;
  /** Refetch everything a decision can change (no optimistic updates). */
  const refresh = useCallback(
    () => Promise.all([reloadAnomaly(), reloadOverview(), reloadHistory()]),
    [reloadAnomaly, reloadOverview, reloadHistory],
  );
  return { overview, anomaly, sources, history, refresh };
}

/** Simulation is an explicit, user-triggered, read-only action. */
export function useSimulation(resultId, anomalyId) {
  const [state, setState] = useState({ data: null, error: null, loading: false });
  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await dataDetectiveApi.simulateCorrection(anomalyId, resultId);
      setState({ data, error: null, loading: false });
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
    }
  }, [resultId, anomalyId]);
  return { ...state, run };
}

/**
 * Submits a decision. Resolves with the backend response, or throws: the
 * caller shows the error and must not pretend the decision was recorded.
 */
export function useDecision(anomalyId) {
  const [submitting, setSubmitting] = useState(false);
  const submit = useCallback(
    async ({ decision, reason }) => {
      setSubmitting(true);
      try {
        const response = await dataDetectiveApi.submitDecision(anomalyId, { decision, reason });
        if (response && response.success === false) {
          throw new Error(response.message || 'Le serveur a refusé la décision.');
        }
        return response;
      } finally {
        setSubmitting(false);
      }
    },
    [anomalyId],
  );
  return { submit, submitting };
}
