/**
 * In-memory mock backend for offline demos. Its data is a snapshot exported
 * from the real backend (back-end: `npm run export:mock`), so every number
 * shown in mock mode was computed by the backend. Decisions are kept in
 * memory for the lifetime of the page; reload to reset.
 */
import snapshot from '../mocks/dataDetectiveMock.generated.json';
import { ApiError } from './httpClient';
import { MOCK_FAIL_DECISIONS, MOCK_LATENCY_MS } from './config';

const clone = (value) => structuredClone(value);
const delay = (ms = MOCK_LATENCY_MS) =>
  new Promise((resolve) => setTimeout(resolve, ms * (0.6 + Math.random() * 0.8)));

const RESOLVED = new Set(['ACCEPTED', 'REJECTED']);
const DECISION_TO_STATUS = { ACCEPT: 'ACCEPTED', REVIEW: 'NEEDS_REVIEW', REJECT: 'REJECTED' };

const state = {
  statuses: Object.fromEntries(snapshot.anomalies.map((a) => [a.id, a.status])),
  history: [],
};

function assertResult(resultId) {
  if (resultId !== snapshot.resultId) throw new ApiError(`Résultat ${resultId} introuvable.`, { status: 404 });
}
function assertAnomaly(anomalyId) {
  if (!state.statuses[anomalyId]) throw new ApiError(`Anomalie ${anomalyId} introuvable.`, { status: 404 });
}

/** Mirrors the backend: statistics follow statuses; current value = original + accepted (independent) impacts. */
function overview() {
  const o = clone(snapshot.overview);
  const ids = Object.keys(state.statuses);
  const resolved = ids.filter((id) => RESOLVED.has(state.statuses[id])).length;
  const accepted = ids.filter((id) => state.statuses[id] === 'ACCEPTED');
  o.statistics = { ...o.statistics, resolved, pending: ids.length - resolved };
  o.result.verificationStatus = ids.length - resolved > 0 ? 'TO_VERIFY' : 'VERIFIED';
  o.result.appliedCorrections = accepted;
  o.result.currentValue =
    o.result.originalValue + accepted.reduce((sum, id) => sum + snapshot.simulations[id].difference, 0);
  for (const day of o.result.daily ?? []) {
    day.anomalies = day.anomalies.map((a) => ({ ...a, status: state.statuses[a.id] ?? a.status }));
  }
  return o;
}

export const mockDataDetectiveApi = {
  async getOverview(resultId) {
    await delay();
    assertResult(resultId);
    return overview();
  },

  async getSources(resultId) {
    await delay();
    assertResult(resultId);
    return clone(snapshot.sources);
  },

  async getAnomalies(resultId) {
    await delay();
    assertResult(resultId);
    return { anomalies: snapshot.anomalies.map((a) => ({ ...clone(a), status: state.statuses[a.id] })) };
  },

  async getAnomaly(anomalyId) {
    await delay();
    assertAnomaly(anomalyId);
    return { ...clone(snapshot.details[anomalyId]), status: state.statuses[anomalyId] };
  },

  async simulateCorrection(anomalyId, resultId) {
    await delay(MOCK_LATENCY_MS * 1.6);
    assertResult(resultId);
    assertAnomaly(anomalyId);
    return clone(snapshot.simulations[anomalyId]);
  },

  async submitDecision(anomalyId, { decision, reason }) {
    await delay(MOCK_LATENCY_MS * 1.3);
    if (MOCK_FAIL_DECISIONS) {
      throw new ApiError('Le serveur n’a pas pu enregistrer la décision (erreur simulée).', { status: 500 });
    }
    assertAnomaly(anomalyId);
    const newStatus = DECISION_TO_STATUS[decision];
    if (!newStatus) throw new ApiError(`Décision inconnue : ${decision}.`, { status: 400 });
    if (!reason?.trim()) throw new ApiError('Une justification est obligatoire.', { status: 400 });
    const previousStatus = state.statuses[anomalyId];
    if (RESOLVED.has(previousStatus)) throw new ApiError('Cette anomalie a déjà été traitée.', { status: 409 });

    const createdAt = new Date().toISOString();
    state.statuses[anomalyId] = newStatus;
    const id = `HIST-${String(state.history.length + 1).padStart(3, '0')}`;
    state.history.unshift({ id, anomalyId, decision, previousStatus, newStatus, reason: reason.trim(), user: 'Analyste Surfrider', createdAt });
    return { success: true, id, anomalyId, status: newStatus, previousStatus, decision, reason: reason.trim(), createdAt };
  },

  async getHistory(resultId) {
    await delay();
    assertResult(resultId);
    return { history: clone(state.history) };
  },
};

export const mockSessionsApi = {
  async getSpots() {
    await delay();
    return clone(snapshot.spots);
  },
  async getSessions() {
    await delay();
    return { sessions: clone(snapshot.sessions) };
  },
  async addSession() {
    await delay();
    // Detection runs on the backend only: never fake it in the browser.
    throw new ApiError('L’ajout de session nécessite le backend (mode démo hors ligne en lecture seule).', { status: 503 });
  },
};
