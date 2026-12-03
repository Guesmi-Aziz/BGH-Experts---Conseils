/**
 * Data-quality rules. Each rule inspects the source records and returns
 * findings; it never changes the data. A finding carries the evidence
 * (affected records, fields), an explanation and a proposed correction
 * expressed as the records to exclude from the calculation.
 */

const FIELD_LABELS = { reservationId: 'identifiant de réservation', date: 'date', status: 'statut' };
const REQUIRED_FIELDS = ['reservationId', 'date', 'status'];
const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';
const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : iso);

export const duplicateReservationRule = {
  type: 'DUPLICATE',
  validationRule: 'Une réservation ne doit être comptée qu’une seule fois.',
  detect(records) {
    const groups = new Map();
    for (const r of records) {
      if (isBlank(r.reservationId)) continue;
      if (!groups.has(r.reservationId)) groups.set(r.reservationId, []);
      groups.get(r.reservationId).push(r);
    }
    return [...groups.entries()]
      .filter(([, group]) => group.length > 1)
      .map(([reservationId, group]) => {
        const ids = group.map((r) => r.id);
        const [kept, ...others] = group;
        const counted = group.filter((r) => r.status === 'CONFIRMED');
        const excluded = others.filter((r) => r.status === 'CONFIRMED').map((r) => r.id);
        const identical = group.every((r) => r.date === kept.date && r.status === kept.status);
        return {
          severity: counted.length > 1 ? 'HIGH' : 'MEDIUM',
          description: 'Réservation en double détectée',
          affectedRecords: ids,
          highlightedFields: ['reservationId'],
          explanation:
            `${group.length} enregistrements (${ids.join(', ')}) partagent le même identifiant de réservation (${reservationId})` +
            (identical ? ', à la même date et avec le même statut' : '') +
            `. ${counted.length > 1 ? 'La même réservation est donc comptée plusieurs fois dans le calcul.' : 'Un seul est compté, mais la donnée doit être nettoyée.'}`,
          originalData: { reservationId, recordsCount: group.length },
          correction: {
            action: 'EXCLUDE_DUPLICATE',
            description: excluded.length
              ? `Exclure ${excluded.join(', ')} du calcul et conserver ${kept.id}.`
              : 'Aucun enregistrement supplémentaire n’est compté : signaler le doublon sans modifier le calcul.',
            excludedRecordIds: excluded,
          },
        };
      });
  },
};

export const missingRequiredFieldRule = {
  type: 'MISSING_DATA',
  validationRule: 'Chaque réservation doit avoir un identifiant, une date de séjour et un statut.',
  detect(records) {
    return records
      .map((r) => ({ record: r, missing: REQUIRED_FIELDS.filter((f) => isBlank(r[f])) }))
      .filter(({ missing }) => missing.length > 0)
      .map(({ record, missing }) => {
        const labels = missing.map((f) => FIELD_LABELS[f]).join(', ');
        return {
          severity: 'MEDIUM',
          description: missing.length === 1 && missing[0] === 'date'
            ? 'Date de réservation manquante'
            : `Donnée obligatoire manquante (${labels})`,
          affectedRecords: [record.id],
          highlightedFields: missing,
          explanation:
            `L’enregistrement ${record.id} ne comporte pas de ${labels}.` +
            (record.status === 'CONFIRMED'
              ? ' Il est bien compté comme réservation confirmée, mais on ne peut pas vérifier qu’il concerne la période de l’événement.'
              : ''),
          originalData: { reservationId: record.reservationId ?? null, missingFields: missing },
          correction: {
            action: 'FLAG_FOR_COMPLETION',
            description:
              'Conserver la réservation dans le calcul et demander au service réservation de compléter la donnée manquante.',
            excludedRecordIds: [],
          },
        };
      });
  },
};

export const cancelledButConfirmedRule = {
  type: 'INCONSISTENT_DATA',
  validationRule:
    'Une réservation annulée (date d’annulation renseignée) ne peut pas avoir le statut « Confirmée ».',
  detect(records) {
    return records
      .filter((r) => r.status === 'CONFIRMED' && !isBlank(r.cancelledAt))
      .map((r) => ({
        severity: 'MEDIUM',
        description: 'Réservation confirmée portant une date d’annulation',
        affectedRecords: [r.id],
        highlightedFields: ['status', 'cancelledAt'],
        explanation:
          `${r.id} a le statut « Confirmée » mais possède une date d’annulation au ${frDate(r.cancelledAt)}. ` +
          'Les deux informations se contredisent : la réservation a peut-être été annulée sans mise à jour du statut.',
        originalData: { reservationId: r.reservationId, status: r.status, cancelledAt: r.cancelledAt },
        correction: {
          action: 'EXCLUDE_CANCELLED',
          description: `Considérer ${r.id} comme annulée et l’exclure du calcul.`,
          excludedRecordIds: [r.id],
        },
      }));
  },
};

/** Order matters: it defines the order in which new anomaly IDs are assigned. */
export const RULES = [duplicateReservationRule, missingRequiredFieldRule, cancelledButConfirmedRule];
