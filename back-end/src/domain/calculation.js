/**
 * Business rule for the "Places disponibles" result:
 *   available places = total places − CONFIRMED records counted
 * `excludedRecordIds` lets callers apply corrections (simulated or accepted)
 * without ever modifying the source records.
 */
export function computeAvailablePlaces(result, records, excludedRecordIds = []) {
  const excluded = new Set(excludedRecordIds);
  const countedReservations = records.filter(
    (r) => r.status === 'CONFIRMED' && !excluded.has(r.id),
  ).length;
  return {
    totalPlaces: result.totalPlaces,
    countedReservations,
    availablePlaces: result.totalPlaces - countedReservations,
  };
}

export function describeCalculation(calc) {
  return {
    calculationRule: `Places totales (${calc.totalPlaces}) − Réservations confirmées comptées (${calc.countedReservations})`,
    inputs: [
      { label: 'Places totales', value: calc.totalPlaces },
      { label: 'Réservations confirmées comptées', value: calc.countedReservations },
    ],
  };
}

export function compareCalculations(before, after) {
  const metric = (label, key) => ({
    label,
    original: before[key],
    estimated: after[key],
    difference: after[key] - before[key],
  });
  return [
    metric('Places disponibles', 'availablePlaces'),
    metric('Réservations comptées', 'countedReservations'),
    metric('Places totales', 'totalPlaces'),
  ];
}
