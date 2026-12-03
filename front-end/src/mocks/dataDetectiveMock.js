/**
 * Demonstration dataset for the Data Detective mock backend.
 *
 * This file plays the role of the backend's database + detection output.
 * Nothing in the UI reads it directly: it is only consumed by
 * `services/mockDataDetectiveApi.js`, which returns the same payload shapes
 * as the real API contract (see INTEGRATION.md).
 *
 * Scenario: a venue with 48 places. 36 CONFIRMED records are counted, so the
 * application displays 12 available places. Reservation R104 was imported
 * twice (REC-101 and REC-102).
 *
 * Coherence (checked by hand):
 *   - 38 source records in total (REC-101 … REC-138)
 *   - 36 CONFIRMED + 2 CANCELLED (REC-120, REC-129)
 *   - 48 - 36 = 12 available places
 */

export const RESULT_ID = 'RESULT-001';

const CANCELLED = new Set(['REC-120', 'REC-129']);

function buildRecords() {
  const records = [];
  let reservationNumber = 103;
  for (let n = 101; n <= 138; n += 1) {
    const id = `REC-${n}`;
    // REC-101 and REC-102 share the same reservation (the duplicate).
    const reservationId = n === 102 ? 'R104' : `R${++reservationNumber}`;
    const day = String(1 + ((n * 7) % 9)).padStart(2, '0');
    records.push({
      id,
      reservationId,
      date: `2026-12-${day}`,
      status: CANCELLED.has(id) ? 'CANCELLED' : 'CONFIRMED',
      cancelledAt: CANCELLED.has(id) ? '2026-11-28' : null,
    });
  }

  const byId = Object.fromEntries(records.map((r) => [r.id, r]));
  // Duplicate: identical copy of the same reservation.
  byId['REC-101'].reservationId = 'R104';
  byId['REC-101'].date = '2026-12-03';
  byId['REC-102'].date = '2026-12-03';
  // Missing data: confirmed reservation without a date.
  byId['REC-117'].date = null;
  // Inconsistent data: marked CONFIRMED but carries a cancellation date.
  byId['REC-133'].cancelledAt = '2026-12-01';
  return records;
}

export function createMockDatabase() {
  return {
    result: {
      id: RESULT_ID,
      name: 'Places disponibles',
      description:
        "Nombre de places encore réservables pour l'événement du 3 au 9 décembre 2026.",
      originalValue: 12,
      unit: 'places',
      unitLabels: { singular: 'place disponible', plural: 'places disponibles' },
      calculationRule: 'Places totales (48) − Réservations confirmées comptées (36)',
      calculatedAt: '2026-12-03T08:30:00Z',
      inputs: [
        { label: 'Places totales', value: 48 },
        { label: 'Réservations confirmées comptées', value: 36 },
      ],
    },
    records: buildRecords(),
    anomalies: [
      {
        id: 'ANOM-001',
        type: 'DUPLICATE',
        severity: 'HIGH',
        status: 'PENDING',
        description: 'Réservation en double détectée',
        affectedRecords: ['REC-101', 'REC-102'],
        highlightedFields: ['reservationId'],
        validationRule: 'Une réservation ne doit être comptée qu’une seule fois.',
        explanation:
          'Deux enregistrements partagent le même identifiant de réservation (R104), à la même date et avec le même statut. La même réservation est donc comptée deux fois dans le calcul.',
        detectedAt: '2026-12-03T09:12:00Z',
        originalData: { reservationId: 'R104', recordsCount: 2 },
        proposedCorrection: {
          action: 'EXCLUDE_DUPLICATE',
          description: 'Exclure un des deux enregistrements en double du calcul (REC-102).',
        },
        simulation: {
          originalValue: 12,
          estimatedValue: 13,
          difference: 1,
          explanation:
            'La réservation R104 était comptée deux fois. En ne la comptant qu’une seule fois, le nombre de réservations confirmées passe de 36 à 35 : une place de plus est disponible.',
          metrics: [
            { label: 'Places disponibles', original: 12, estimated: 13, difference: 1 },
            { label: 'Réservations comptées', original: 36, estimated: 35, difference: -1 },
            { label: 'Places totales', original: 48, estimated: 48, difference: 0 },
          ],
          isSimulation: true,
        },
      },
      {
        id: 'ANOM-002',
        type: 'MISSING_DATA',
        severity: 'MEDIUM',
        status: 'PENDING',
        description: 'Date de réservation manquante',
        affectedRecords: ['REC-117'],
        highlightedFields: ['date'],
        validationRule: 'Chaque réservation confirmée doit avoir une date de séjour.',
        explanation:
          'L’enregistrement REC-117 est confirmé mais ne comporte aucune date. Il est bien compté, mais on ne peut pas vérifier qu’il concerne la période de l’événement.',
        detectedAt: '2026-12-03T09:12:00Z',
        originalData: { reservationId: 'R119', missingField: 'date' },
        proposedCorrection: {
          action: 'FLAG_FOR_COMPLETION',
          description:
            'Conserver la réservation dans le calcul et demander au service réservation de compléter la date.',
        },
        simulation: {
          originalValue: 12,
          estimatedValue: 12,
          difference: 0,
          explanation:
            'La correction proposée ne retire aucune réservation : le résultat reste inchangé. Elle permet seulement de documenter la donnée manquante.',
          metrics: [
            { label: 'Places disponibles', original: 12, estimated: 12, difference: 0 },
            { label: 'Réservations comptées', original: 36, estimated: 36, difference: 0 },
          ],
          isSimulation: true,
        },
      },
      {
        id: 'ANOM-003',
        type: 'INCONSISTENT_DATA',
        severity: 'MEDIUM',
        status: 'PENDING',
        description: 'Réservation confirmée portant une date d’annulation',
        affectedRecords: ['REC-133'],
        highlightedFields: ['status', 'cancelledAt'],
        validationRule:
          'Une réservation annulée (date d’annulation renseignée) ne peut pas avoir le statut « Confirmée ».',
        explanation:
          'REC-133 a le statut « Confirmée » mais possède une date d’annulation au 01/12/2026. Les deux informations se contredisent : la réservation a peut-être été annulée sans mise à jour du statut.',
        detectedAt: '2026-12-03T09:12:00Z',
        originalData: { reservationId: 'R135', status: 'CONFIRMED', cancelledAt: '2026-12-01' },
        proposedCorrection: {
          action: 'EXCLUDE_CANCELLED',
          description: 'Considérer REC-133 comme annulée et l’exclure du calcul.',
        },
        simulation: {
          originalValue: 12,
          estimatedValue: 13,
          difference: 1,
          explanation:
            'Si REC-133 est bien annulée, elle ne doit pas être comptée : 35 réservations au lieu de 36. Cette simulation est indépendante de celle des autres anomalies.',
          metrics: [
            { label: 'Places disponibles', original: 12, estimated: 13, difference: 1 },
            { label: 'Réservations comptées', original: 36, estimated: 35, difference: -1 },
          ],
          isSimulation: true,
        },
      },
    ],
    history: [],
  };
}
