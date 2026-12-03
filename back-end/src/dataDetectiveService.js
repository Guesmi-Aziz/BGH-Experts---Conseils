import { transaction } from './db/connection.js';
import { compareCalculations, computeExposure, describeCalculation, mergeEffects } from './domain/calculation.js';
import { detectAnomalies } from './domain/detection.js';
import { humanDuration } from './domain/time.js';
import { spotLabel } from './domain/spots.js';
import { badRequest, conflict, notFound } from './errors.js';

const FINAL_STATUSES = new Set(['ACCEPTED', 'REJECTED']);
const DECISION_TO_STATUS = { ACCEPT: 'ACCEPTED', REVIEW: 'NEEDS_REVIEW', REJECT: 'REJECTED' };
const MAX_REASON_LENGTH = 2000;

/** Columns of the source evidence, so the frontend does not hardcode the domain. */
export const SESSION_FIELDS = [
  { key: 'id', label: 'Session', type: 'id' },
  { key: 'waterman', label: 'Surfeur·euse', type: 'text' },
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'startTime', label: 'Début', type: 'time' },
  { key: 'endTime', label: 'Fin', type: 'time' },
  { key: 'declaredDuration', label: 'Durée déclarée', type: 'text' },
  { key: 'submittedAt', label: 'Reçue le', type: 'timestamp' },
  { key: 'waveHeight', label: 'Vagues (m)', type: 'number' },
];


const publicResult = (r) => ({ ...r, spotLabel: spotLabel(r.spot) });

const publicSession = ({ origin, spot, waterTemperature, ...rest }) => rest; // eslint-disable-line no-unused-vars

function publicAnomaly(a) {
  const { effect, resultId, ...rest } = a; // eslint-disable-line no-unused-vars
  return rest;
}

function listItem(a) {
  const { originalData, proposedCorrection, explanation, ...rest } = publicAnomaly(a); // eslint-disable-line no-unused-vars
  return rest;
}

function simulationExplanation(anomaly, before, after) {
  const diff = after.exposureMinutes - before.exposureMinutes;
  const was = humanDuration(before.exposureMinutes);
  const now = humanDuration(after.exposureMinutes);
  if (diff === 0) {
    return `La correction proposée ne change aucune durée prise en compte : le temps d’exposition reste de ${was}. Elle permet seulement de documenter l’anomalie.`;
  }
  const cause = {
    DUPLICATE: `La même session était comptée ${anomaly.originalData.copies} fois. En ne la comptant qu’une seule fois`,
    MISSING_DATA: `La session ${anomaly.affectedRecords[0]} n’était pas comptée faute de durée. En retenant la durée proposée`,
    INCONSISTENT_DATA: `La durée déclarée de ${anomaly.affectedRecords[0]} contredit ses heures de début et de fin. En retenant la durée réelle`,
  }[anomaly.type] ?? 'En appliquant la correction proposée';
  return `${cause}, le temps d’exposition cumulé passe de ${was} à ${now} (${humanDuration(diff, { signed: true })}). Cette simulation est indépendante des autres anomalies.`;
}

/**
 * Same calculation rule, applied day by day over the period: the days add up to
 * originalValue. `anomalies` lists the anomalies touching a session of that day.
 */
function dailyBreakdown(result, sessions, anomalies) {
  const days = [];
  for (let d = new Date(`${result.periodStart}T00:00:00Z`); d <= new Date(`${result.periodEnd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toISOString().slice(0, 10);
    const daySessions = sessions.filter((s) => s.date === date);
    const ids = new Set(daySessions.map((s) => s.id));
    const calc = computeExposure(daySessions);
    days.push({
      date,
      minutes: calc.exposureMinutes,
      sessions: daySessions.length,
      anomalies: anomalies.filter((a) => a.affectedRecords.some((id) => ids.has(id))).map((a) => ({ id: a.id, status: a.status })),
    });
  }
  return days;
}

export function createDataDetectiveService(repo, db) {
  const requireResult = (resultId) => {
    const result = repo.getResult(resultId);
    if (!result) throw notFound(`Résultat ${resultId} introuvable.`);
    return publicResult(result);
  };
  const requireAnomaly = (anomalyId) => {
    const anomaly = repo.getAnomaly(anomalyId);
    if (!anomaly) throw notFound(`Anomalie ${anomalyId} introuvable.`);
    return anomaly;
  };

  return {
    /** Runs detection on every result's sessions and stores new findings. Idempotent. */
    syncAnomalies() {
      const now = new Date().toISOString();
      transaction(db, () => {
        for (const result of repo.listResults()) {
          for (const finding of detectAnomalies(repo.listSessionsFor(result))) {
            repo.upsertAnomaly(result.id, finding, now);
          }
        }
      });
    },

    getOverview(resultId) {
      const result = requireResult(resultId);
      const sessions = repo.listSessionsFor(result);
      const anomalies = repo.listAnomalies(resultId);
      const original = computeExposure(sessions);
      const accepted = anomalies.filter((a) => a.status === 'ACCEPTED');
      const corrected = computeExposure(sessions, mergeEffects(accepted.map((a) => a.effect)));
      const resolved = anomalies.filter((a) => FINAL_STATUSES.has(a.status)).length;
      const pending = anomalies.length - resolved;
      const lastSubmission = sessions.map((s) => s.submittedAt).sort().at(-1);

      return {
        result: {
          ...result,
          originalValue: original.exposureMinutes,
          ...describeCalculation(result, original),
          calculatedAt: lastSubmission ?? null,
          currentValue: corrected.exposureMinutes,
          appliedCorrections: accepted.map((a) => a.id),
          verificationStatus: pending > 0 ? 'TO_VERIFY' : 'VERIFIED',
          daily: dailyBreakdown(result, sessions, anomalies),
        },
        statistics: { totalRecords: sessions.length, anomalies: anomalies.length, resolved, pending },
      };
    },

    getSources(resultId) {
      const result = requireResult(resultId);
      return { records: repo.listSessionsFor(result).map(publicSession), fields: SESSION_FIELDS };
    },

    listAnomalies(resultId) {
      requireResult(resultId);
      return { anomalies: repo.listAnomalies(resultId).map(listItem) };
    },

    getAnomaly(anomalyId) {
      return publicAnomaly(requireAnomaly(anomalyId));
    },

    /** Read-only: recomputes the result with only this anomaly's correction applied. */
    simulate(anomalyId, resultId) {
      const anomaly = requireAnomaly(anomalyId);
      if (resultId && resultId !== anomaly.resultId) {
        throw badRequest(`L’anomalie ${anomalyId} ne concerne pas le résultat ${resultId}.`);
      }
      const result = requireResult(anomaly.resultId);
      const sessions = repo.listSessionsFor(result);
      const before = computeExposure(sessions);
      const after = computeExposure(sessions, anomaly.effect);
      return {
        originalValue: before.exposureMinutes,
        estimatedValue: after.exposureMinutes,
        difference: after.exposureMinutes - before.exposureMinutes,
        unit: 'minutes',
        explanation: simulationExplanation(anomaly, before, after),
        metrics: compareCalculations(before, after),
        isSimulation: true,
      };
    },

    decide(anomalyId, { decision, reason, user }) {
      const newStatus = DECISION_TO_STATUS[decision];
      if (!newStatus) throw badRequest('Décision invalide : valeurs acceptées ACCEPT, REVIEW ou REJECT.');
      const cleanReason = typeof reason === 'string' ? reason.trim() : '';
      if (!cleanReason) throw badRequest('Une justification est obligatoire.');
      if (cleanReason.length > MAX_REASON_LENGTH) {
        throw badRequest(`La justification ne doit pas dépasser ${MAX_REASON_LENGTH} caractères.`);
      }
      const author = typeof user === 'string' && user.trim() ? user.trim().slice(0, 120) : 'Analyste Surfrider';

      return transaction(db, () => {
        const anomaly = requireAnomaly(anomalyId);
        if (FINAL_STATUSES.has(anomaly.status)) {
          throw conflict(`L’anomalie ${anomalyId} a déjà été traitée (statut ${anomaly.status}).`);
        }
        const createdAt = new Date().toISOString();
        repo.setAnomalyStatus(anomalyId, newStatus);
        const historyId = repo.insertDecision({
          anomalyId, resultId: anomaly.resultId, decision, previousStatus: anomaly.status, newStatus,
          reason: cleanReason, user: author, createdAt,
        });
        return {
          success: true, id: historyId, anomalyId, status: newStatus, previousStatus: anomaly.status,
          decision, reason: cleanReason, user: author, createdAt,
        };
      });
    },

    getHistory(resultId) {
      requireResult(resultId);
      return { history: repo.listHistory(resultId) };
    },
  };
}
