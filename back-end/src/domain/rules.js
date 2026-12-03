/**
 * Data-quality rules on surf sessions. Each rule only reads the sessions and
 * returns findings: evidence (affected sessions, fields), an explanation and a
 * proposed correction expressed as an effect on the calculation
 * ({ exclude, overrides }). Sessions themselves are never modified.
 */
import { frDate, frTime, humanDuration, minutesBetween, parseHHMM } from './time.js';

const TOLERANCE_MINUTES = 15;
const REQUIRED = ['waterman', 'date', 'startTime', 'declaredDuration'];
const FIELD_LABELS = {
  waterman: 'surfeur·euse',
  date: 'date',
  startTime: 'heure de début',
  endTime: 'heure de fin',
  declaredDuration: 'durée déclarée',
};
const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';
const parisTime = (iso) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso));

const duplicateKey = (s) =>
  [s.waterman, s.spot, s.date, s.startTime].some(isBlank) ? null : `${s.waterman}|${s.spot}|${s.date}|${s.startTime}`;

/** Durations whose value is not questioned by any rule — used as a reference for estimates. */
function reliableDurations(sessions) {
  const seen = new Set();
  const out = [];
  for (const s of [...sessions].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))) {
    const key = duplicateKey(s);
    if (key && seen.has(key)) continue; // later copy of a duplicate
    if (key) seen.add(key);
    const declared = parseHHMM(s.declaredDuration);
    if (declared === null) continue;
    const actual = minutesBetween(s.startTime, s.endTime);
    if (actual !== null && (actual <= 0 || Math.abs(declared - actual) > TOLERANCE_MINUTES)) continue;
    out.push(declared);
  }
  return out;
}

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2 / 5) * 5;
}

export const duplicateSessionRule = {
  type: 'DUPLICATE',
  validationRule:
    'Une session de surf (même surfeur·euse, même spot, même date, même heure de début) ne doit être comptée qu’une seule fois.',
  detect(sessions) {
    const groups = new Map();
    for (const s of sessions) {
      const key = duplicateKey(s);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    return [...groups.values()]
      .filter((g) => g.length > 1)
      .map((group) => {
        const sorted = [...group].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
        const [kept, ...copies] = sorted;
        const ids = sorted.map((s) => s.id);
        const counted = copies.filter((s) => parseHHMM(s.declaredDuration) !== null);
        const extra = counted.reduce((sum, s) => sum + parseHHMM(s.declaredDuration), 0);
        const gapSeconds = Math.round((Date.parse(copies.at(-1).submittedAt) - Date.parse(kept.submittedAt)) / 1000);
        const gap = gapSeconds < 120 ? `${gapSeconds} secondes` : `${Math.round(gapSeconds / 60)} minutes`;
        return {
          severity: extra > 0 ? 'HIGH' : 'MEDIUM',
          description: 'Session de surf envoyée en double',
          affectedRecords: ids,
          highlightedFields: ['waterman', 'date', 'startTime', 'submittedAt'],
          explanation:
            `La session de ${kept.waterman} du ${frDate(kept.date)} à ${frTime(kept.startTime)} a été reçue ${sorted.length} fois, ` +
            `à ${gap} d’intervalle (${sorted.map((s) => `${s.id} à ${parisTime(s.submittedAt)}`).join(', ')}). ` +
            `C’est typiquement un renvoi automatique de l’application après une perte de réseau sur la plage : ` +
            (extra > 0
              ? `${humanDuration(extra)} d’exposition est donc comptée en trop.`
              : 'aucune durée supplémentaire n’est comptée, mais la donnée doit être nettoyée.'),
          originalData: {
            waterman: kept.waterman,
            date: kept.date,
            startTime: kept.startTime,
            copies: sorted.length,
            submittedAt: sorted.map((s) => s.submittedAt),
          },
          correction: {
            action: 'EXCLUDE_DUPLICATE',
            description: `Ne compter cette session qu’une fois : exclure ${copies.map((s) => s.id).join(', ')} (envoi en double) et conserver ${kept.id}.`,
            effect: { exclude: copies.map((s) => s.id), overrides: {} },
          },
        };
      });
  },
};

export const missingDataRule = {
  type: 'MISSING_DATA',
  validationRule:
    'Chaque session doit indiquer le·la surfeur·euse, la date, l’heure de début et la durée de baignade (hh:mm).',
  detect(sessions) {
    const reference = median(reliableDurations(sessions));
    return sessions
      .map((s) => ({ session: s, missing: REQUIRED.filter((f) => isBlank(s[f])) }))
      .filter(({ missing }) => missing.length > 0)
      .map(({ session: s, missing }) => {
        const labels = missing.map((f) => FIELD_LABELS[f]).join(', ');
        const highlighted = [...missing, ...(isBlank(s.endTime) && missing.includes('declaredDuration') ? ['endTime'] : [])];
        const fromTimes = minutesBetween(s.startTime, s.endTime);
        let correction;
        if (!missing.includes('declaredDuration')) {
          correction = {
            action: 'FLAG_FOR_COMPLETION',
            description: 'Conserver la session dans le calcul et demander au surfeur·euse de compléter la donnée manquante.',
            effect: { exclude: [], overrides: {} },
          };
        } else if (fromTimes !== null && fromTimes > 0) {
          correction = {
            action: 'FILL_FROM_TIMES',
            description: `Utiliser la durée calculée à partir des heures de début et de fin : ${humanDuration(fromTimes)}.`,
            effect: { exclude: [], overrides: { [s.id]: fromTimes } },
          };
        } else if (reference !== null) {
          correction = {
            action: 'ESTIMATE_MEDIAN',
            description: `Estimer la durée à ${humanDuration(reference)}, la durée médiane des sessions fiables du spot sur la période (estimation à confirmer avec le surfeur·euse).`,
            effect: { exclude: [], overrides: { [s.id]: reference } },
          };
        } else {
          correction = {
            action: 'FLAG_FOR_COMPLETION',
            description: 'Aucune durée de référence disponible : demander au surfeur·euse de compléter la session.',
            effect: { exclude: [], overrides: {} },
          };
        }
        return {
          severity: missing.includes('declaredDuration') ? 'MEDIUM' : 'LOW',
          description: missing.includes('declaredDuration') ? 'Durée de baignade manquante' : `Donnée obligatoire manquante (${labels})`,
          affectedRecords: [s.id],
          highlightedFields: highlighted,
          explanation:
            `La session ${s.id}${s.waterman ? ` de ${s.waterman}` : ''}${s.date ? ` du ${frDate(s.date)}` : ''} ne comporte pas de ${labels}` +
            (missing.includes('declaredDuration') && isBlank(s.endTime) ? ' ni d’heure de fin (application probablement fermée avant la fin de la session)' : '') +
            '.' +
            (missing.includes('declaredDuration')
              ? ' Elle n’est donc pas comptée dans le temps d’exposition, qui est sous-estimé.'
              : ''),
          originalData: { sessionId: s.id, missingFields: missing, startTime: s.startTime ?? null, endTime: s.endTime ?? null },
          correction,
        };
      });
  },
};

export const inconsistentDurationRule = {
  type: 'INCONSISTENT_DATA',
  validationRule: `La durée déclarée doit correspondre à l’écart entre l’heure de début et l’heure de fin (tolérance ${TOLERANCE_MINUTES} min), et la fin doit être après le début.`,
  detect(sessions) {
    return sessions.flatMap((s) => {
      const declared = parseHHMM(s.declaredDuration);
      const actual = minutesBetween(s.startTime, s.endTime);
      if (declared === null || actual === null) return [];
      if (actual > 0 && Math.abs(declared - actual) <= TOLERANCE_MINUTES) return [];
      const endBeforeStart = actual <= 0;
      return [
        {
          severity: endBeforeStart ? 'MEDIUM' : Math.abs(declared - actual) >= 60 ? 'HIGH' : 'MEDIUM',
          description: endBeforeStart
            ? 'Heure de fin antérieure à l’heure de début'
            : 'Durée déclarée incohérente avec les heures de la session',
          affectedRecords: [s.id],
          highlightedFields: ['startTime', 'endTime', 'declaredDuration'],
          explanation: endBeforeStart
            ? `La session ${s.id} se termine (${frTime(s.endTime)}) avant d’avoir commencé (${frTime(s.startTime)}). La durée déclarée (${s.declaredDuration}) ne peut pas être vérifiée.`
            : `La session ${s.id} de ${s.waterman} déclare ${humanDuration(declared)} dans l’eau, mais elle va de ${frTime(s.startTime)} à ${frTime(s.endTime)}, soit ${humanDuration(actual)}. ` +
              `L’écart de ${humanDuration(Math.abs(declared - actual))} ressemble à une erreur de saisie.`,
          originalData: { sessionId: s.id, startTime: s.startTime, endTime: s.endTime, declaredDuration: s.declaredDuration, durationFromTimes: actual },
          correction: endBeforeStart
            ? {
                action: 'FLAG_FOR_COMPLETION',
                description: 'Conserver la durée déclarée et demander au surfeur·euse de corriger les heures.',
                effect: { exclude: [], overrides: {} },
              }
            : {
                action: 'USE_DURATION_FROM_TIMES',
                description: `Retenir la durée calculée à partir des heures (${humanDuration(actual)}) au lieu de la durée déclarée (${humanDuration(declared)}).`,
                effect: { exclude: [], overrides: { [s.id]: actual } },
              },
        },
      ];
    });
  },
};

/** Order matters: it defines the order in which new anomaly IDs are assigned. */
export const RULES = [duplicateSessionRule, missingDataRule, inconsistentDurationRule];
