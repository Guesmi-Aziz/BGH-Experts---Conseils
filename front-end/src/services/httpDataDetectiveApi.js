import { request } from './httpClient';

const enc = encodeURIComponent;

/** Real backend adapter — routes follow the contract in INTEGRATION.md. */
export const httpDataDetectiveApi = {
  getOverview: (resultId, opts) => request(`/data-detective/results/${enc(resultId)}`, opts),

  getSources: (resultId, opts) => request(`/data-detective/results/${enc(resultId)}/sources`, opts),

  getAnomalies: (resultId, opts) =>
    request(`/data-detective/results/${enc(resultId)}/anomalies`, opts),

  getAnomaly: (anomalyId, opts) => request(`/data-detective/anomalies/${enc(anomalyId)}`, opts),

  simulateCorrection: (anomalyId, resultId) =>
    request(`/data-detective/anomalies/${enc(anomalyId)}/simulate`, {
      method: 'POST',
      body: { resultId },
    }),

  submitDecision: (anomalyId, { decision, reason }) =>
    request(`/data-detective/anomalies/${enc(anomalyId)}/decision`, {
      method: 'POST',
      body: { decision, reason },
    }),

  getHistory: (resultId, opts) => request(`/data-detective/results/${enc(resultId)}/history`, opts),
};
