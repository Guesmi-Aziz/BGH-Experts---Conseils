import { parseHHMM } from './time.js';
import { frDate } from './time.js';

/**
 * Business rule of the verified result:
 *   exposure time = Σ declared durations of the sessions at the spot over the period.
 * A session without a usable declared duration contributes nothing (and is counted
 * as such). `effect` applies corrections (simulated or accepted) without ever
 * modifying the sessions: { exclude: [ids], overrides: { id: minutes } }.
 */
export function computeExposure(sessions, effect = {}) {
  const exclude = new Set(effect.exclude ?? []);
  const overrides = effect.overrides ?? {};
  let exposureMinutes = 0;
  let countedSessions = 0;
  let sessionsWithoutDuration = 0;
  for (const s of sessions) {
    if (exclude.has(s.id)) continue;
    const minutes = s.id in overrides ? overrides[s.id] : parseHHMM(s.declaredDuration);
    if (minutes === null || minutes === undefined) {
      sessionsWithoutDuration += 1;
      continue;
    }
    exposureMinutes += minutes;
    countedSessions += 1;
  }
  return {
    exposureMinutes,
    countedSessions,
    sessionsWithoutDuration,
    averageMinutes: countedSessions ? Math.round(exposureMinutes / countedSessions) : 0,
  };
}

/** Merges several correction effects (e.g. every accepted anomaly). */
export function mergeEffects(effects) {
  return effects.reduce(
    (acc, e) => ({
      exclude: [...acc.exclude, ...(e.exclude ?? [])],
      overrides: { ...acc.overrides, ...(e.overrides ?? {}) },
    }),
    { exclude: [], overrides: {} },
  );
}

export function describeCalculation(result, calc) {
  const missing = calc.sessionsWithoutDuration
    ? ` (${calc.sessionsWithoutDuration} session${calc.sessionsWithoutDuration > 1 ? 's' : ''} sans durée non comptée${calc.sessionsWithoutDuration > 1 ? 's' : ''})`
    : '';
  return {
    calculationRule:
      `Somme des durées de baignade déclarées de ${calc.countedSessions} sessions${missing} — ` +
      `${result.spotLabel}, du ${frDate(result.periodStart)} au ${frDate(result.periodEnd)}`,
    inputs: [
      { label: 'Sessions comptées', value: calc.countedSessions, unit: 'sessions' },
      { label: 'Sessions sans durée (non comptées)', value: calc.sessionsWithoutDuration, unit: 'sessions' },
      { label: 'Durée moyenne par session', value: calc.averageMinutes, unit: 'minutes' },
    ],
  };
}

export function compareCalculations(before, after) {
  const metric = (label, key, unit) => ({
    label,
    unit,
    original: before[key],
    estimated: after[key],
    difference: after[key] - before[key],
  });
  return [
    metric('Temps d’exposition cumulé', 'exposureMinutes', 'minutes'),
    metric('Sessions comptées', 'countedSessions', 'sessions'),
    metric('Durée moyenne par session', 'averageMinutes', 'minutes'),
  ];
}
