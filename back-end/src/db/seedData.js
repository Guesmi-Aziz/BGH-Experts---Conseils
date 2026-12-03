/**
 * Raw demonstration inputs only: the result configuration and the source
 * records as they were imported. Nothing here is derived — the displayed
 * value, anomalies and simulations are all computed from this data.
 *
 * Scenario: venue with 48 places; reservation R104 was imported twice
 * (REC-101, REC-102), REC-117 has no date, REC-133 is CONFIRMED but has a
 * cancellation date. REC-120 and REC-129 are genuinely cancelled.
 */

export const seedResults = [
  {
    id: 'RESULT-001',
    name: 'Places disponibles',
    description: "Nombre de places encore réservables pour l'événement du 3 au 9 décembre 2026.",
    unit: 'places',
    unitSingular: 'place disponible',
    unitPlural: 'places disponibles',
    totalPlaces: 48,
    calculatedAt: '2026-12-03T08:30:00Z',
  },
];

function buildRecords() {
  const cancelled = { 'REC-120': '2026-11-28', 'REC-129': '2026-11-28' };
  const records = [];
  let reservationNumber = 103;
  for (let n = 101; n <= 138; n += 1) {
    const id = `REC-${n}`;
    const reservationId = n === 102 ? 'R104' : `R${++reservationNumber}`;
    records.push({
      id,
      resultId: 'RESULT-001',
      reservationId,
      date: `2026-12-${String(1 + ((n * 7) % 9)).padStart(2, '0')}`,
      status: cancelled[id] ? 'CANCELLED' : 'CONFIRMED',
      cancelledAt: cancelled[id] ?? null,
    });
  }
  const byId = Object.fromEntries(records.map((r) => [r.id, r]));
  byId['REC-101'].date = '2026-12-03';
  byId['REC-102'].date = '2026-12-03';
  byId['REC-117'].date = null;
  byId['REC-133'].cancelledAt = '2026-12-01';
  return records;
}

export const seedRecords = buildRecords();
