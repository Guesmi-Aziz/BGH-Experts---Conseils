import { transaction } from './db/connection.js';
import { compareCalculations, computeAvailablePlaces, describeCalculation } from './domain/calculation.js';
import { detectAnomalies } from './domain/detection.js';
import { badRequest, conflict, notFound } from './errors.js';

const FINAL_STATUSES = new Set(['ACCEPTED', 'REJECTED']);
const DECISION_TO_STATUS = { ACCEPT: 'ACCEPTED', REVIEW: 'NEEDS_REVIEW', REJECT: 'REJECTED' };
const MAX_REASON_LENGTH = 2000;

const plural = (n, singular, pluralForm) => (Math.abs(n) < 2 ? singular : pluralForm);
const formatDiff = (n) => (n > 0 ? `+${n}` : String(n));

/** API view of an anomaly (internal fields removed). */
function publicAnomaly(a) {
  const { excludedRecordIds, resultId, ...rest } = a; // eslint-disable-line no-unused-vars
  return rest;
}

function listItem(a) {
  const { originalData, proposedCorrection, explanation, ...rest } = publicAnomaly(a); // eslint-disable-line no-unused-vars
  return rest;
}

function simulationExplanation(anomaly, before, after) {
  const diff = after.availablePlaces - before.availablePlaces;
  if (diff === 0 && after.countedReservations === before.countedReservations) {
    return `La correction proposée n’exclut aucun enregistrement du calcul : le résultat reste inchangé (${before.availablePlaces} ${plural(before.availablePlaces, 'place disponible', 'places disponibles')}). Elle permet seulement de documenter l’anomalie.`;
  }
  const cause = {
    DUPLICATE: `La réservation ${anomaly.originalData.reservationId} était comptée ${anomaly.originalData.recordsCount} fois. En ne la comptant qu’une seule fois`,
    INCONSISTENT_DATA: `Si ${anomaly.affectedRecords.join(', ')} est bien annulée, elle ne doit pas être comptée. En l’excluant`,
  }[anomaly.type] ?? 'En appliquant la correction proposée';
  return `${cause}, les réservations confirmées comptées passent de ${before.countedReservations} à ${after.countedReservations} : ${formatDiff(diff)} ${plural(diff, 'place disponible', 'places disponibles')} (${before.availablePlaces} → ${after.availablePlaces}). Cette simulation est indépendante des autres anomalies.`;
}

export function createDataDetectiveService(repo, db) {
  const requireResult = (resultId) => {
    const result = repo.getResult(resultId);
    if (!result) throw notFound(`Résultat ${resultId} introuvable.`);
    return result;
  };
  const requireAnomaly = (anomalyId) => {
    const anomaly = repo.getAnomaly(anomalyId);
    if (!anomaly) throw notFound(`Anomalie ${anomalyId} introuvable.`);
    return anomaly;
  };

  return {
    /** Runs detection on every result and stores new findings. Safe to call repeatedly. */
    syncAnomalies() {
      const now = new Date().toISOString();
      transaction(db, () => {
        for (const resultId of repo.listResultIds()) {
          for (const finding of detectAnomalies(repo.listRecords(resultId))) {
            repo.upsertAnomaly(resultId, finding, now);
          }
        }
      });
    },

    getOverview(resultId) {
      const result = requireResult(resultId);
      const records = repo.listRecords(resultId);
      const anomalies = repo.listAnomalies(resultId);

      const original = computeAvailablePlaces(result, records);
      const accepted = anomalies.filter((a) => a.status === 'ACCEPTED');
      const corrected = computeAvailablePlaces(result, records, accepted.flatMap((a) => a.excludedRecordIds));
      const resolved = anomalies.filter((a) => FINAL_STATUSES.has(a.status)).length;
      const pending = anomalies.length - resolved;

      const { totalPlaces, ...publicResult } = result; // eslint-disable-line no-unused-vars
      return {
        result: {
          ...publicResult,
          originalValue: original.availablePlaces,
          ...describeCalculation(original),
          currentValue: corrected.availablePlaces,
          appliedCorrections: accepted.map((a) => a.id),
          verificationStatus: pending > 0 ? 'TO_VERIFY' : 'VERIFIED',
        },
        statistics: { totalRecords: records.length, anomalies: anomalies.length, resolved, pending },
      };
    },

    getSources(resultId) {
      requireResult(resultId);
      return { records: repo.listRecords(resultId) };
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
      const records = repo.listRecords(anomaly.resultId);
      const before = computeAvailablePlaces(result, records);
      const after = computeAvailablePlaces(result, records, anomaly.excludedRecordIds);
      return {
        originalValue: before.availablePlaces,
        estimatedValue: after.availablePlaces,
        difference: after.availablePlaces - before.availablePlaces,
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
      const author = typeof user === 'string' && user.trim() ? user.trim().slice(0, 120) : 'Analyste';

      return transaction(db, () => {
        const anomaly = requireAnomaly(anomalyId);
        if (FINAL_STATUSES.has(anomaly.status)) {
          throw conflict(`L’anomalie ${anomalyId} a déjà été traitée (statut ${anomaly.status}).`);
        }
        const createdAt = new Date().toISOString();
        repo.setAnomalyStatus(anomalyId, newStatus);
        const historyId = repo.insertDecision({
          anomalyId,
          resultId: anomaly.resultId,
          decision,
          previousStatus: anomaly.status,
          newStatus,
          reason: cleanReason,
          user: author,
          createdAt,
        });
        return {
          success: true,
          id: historyId,
          anomalyId,
          status: newStatus,
          previousStatus: anomaly.status,
          decision,
          reason: cleanReason,
          user: author,
          createdAt,
        };
      });
    },

    getHistory(resultId) {
      requireResult(resultId);
      return { history: repo.listHistory(resultId) };
    },
  };
}
