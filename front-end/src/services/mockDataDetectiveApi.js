/**
 * In-memory mock backend. It mimics the real API contract (same routes'
 * semantics and payload shapes) so the UI can be demonstrated without the
 * backend. State lives for the lifetime of the page; reload to reset the demo.
 *
 * All "business" values (statistics, simulation results, statuses) are
 * produced here, on the mock-backend side — never in UI components.
 */
import { createMockDatabase } from '../mocks/dataDetectiveMock';
import { ApiError } from './httpClient';
import { MOCK_FAIL_DECISIONS, MOCK_LATENCY_MS } from './config';

const db = createMockDatabase();
let historySeq = 0;

const clone = (value) => structuredClone(value);
const delay = (ms = MOCK_LATENCY_MS) =>
  new Promise((resolve) => setTimeout(resolve, ms * (0.6 + Math.random() * 0.8)));

const RESOLVED = new Set(['ACCEPTED', 'REJECTED']);
const DECISION_TO_STATUS = { ACCEPT: 'ACCEPTED', REVIEW: 'NEEDS_REVIEW', REJECT: 'REJECTED' };

function assertResult(resultId) {
  if (resultId !== db.result.id) {
    throw new ApiError(`Résultat ${resultId} introuvable.`, { status: 404 });
  }
}

function findAnomaly(anomalyId) {
  const anomaly = db.anomalies.find((a) => a.id === anomalyId);
  if (!anomaly) throw new ApiError(`Anomalie ${anomalyId} introuvable.`, { status: 404 });
  return anomaly;
}

function statistics() {
  const resolved = db.anomalies.filter((a) => RESOLVED.has(a.status)).length;
  return {
    totalRecords: db.records.length,
    anomalies: db.anomalies.length,
    resolved,
    pending: db.anomalies.length - resolved,
  };
}

// eslint-disable-next-line no-unused-vars
const toListItem = ({ simulation, explanation, originalData, proposedCorrection, ...rest }) => rest;

export const mockDataDetectiveApi = {
  async getOverview(resultId) {
    await delay();
    assertResult(resultId);
    return clone({ result: db.result, statistics: statistics() });
  },

  async getSources(resultId) {
    await delay();
    assertResult(resultId);
    return clone({ records: db.records });
  },

  async getAnomalies(resultId) {
    await delay();
    assertResult(resultId);
    return clone({ anomalies: db.anomalies.map(toListItem) });
  },

  async getAnomaly(anomalyId) {
    await delay();
    // eslint-disable-next-line no-unused-vars
    const { simulation, ...detail } = findAnomaly(anomalyId);
    return clone(detail);
  },

  async simulateCorrection(anomalyId, resultId) {
    await delay(MOCK_LATENCY_MS * 1.6);
    assertResult(resultId);
    return clone(findAnomaly(anomalyId).simulation);
  },

  async submitDecision(anomalyId, { decision, reason }) {
    await delay(MOCK_LATENCY_MS * 1.3);
    if (MOCK_FAIL_DECISIONS) {
      throw new ApiError('Le serveur n’a pas pu enregistrer la décision (erreur simulée).', {
        status: 500,
      });
    }
    const anomaly = findAnomaly(anomalyId);
    const newStatus = DECISION_TO_STATUS[decision];
    if (!newStatus) throw new ApiError(`Décision inconnue : ${decision}.`, { status: 400 });
    if (!reason || !reason.trim()) {
      throw new ApiError('Une justification est obligatoire.', { status: 400 });
    }
    if (RESOLVED.has(anomaly.status)) {
      throw new ApiError('Cette anomalie a déjà été traitée.', { status: 409 });
    }

    const createdAt = new Date().toISOString();
    const previousStatus = anomaly.status;
    anomaly.status = newStatus;
    historySeq += 1;
    db.history.unshift({
      id: `HIST-${String(historySeq).padStart(3, '0')}`,
      anomalyId,
      decision,
      previousStatus,
      newStatus,
      reason: reason.trim(),
      user: 'Analyste (démo)',
      createdAt,
    });

    return clone({
      success: true,
      anomalyId,
      status: newStatus,
      decision,
      reason: reason.trim(),
      createdAt,
    });
  },

  async getHistory(resultId) {
    await delay();
    assertResult(resultId);
    return clone({ history: db.history });
  },
};
