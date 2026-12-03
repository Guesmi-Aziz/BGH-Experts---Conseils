/**
 * Builds the DEMO surf sessions (no open dataset of individual surf sessions
 * exists — that is precisely why Surfrider needs this app).
 *
 * Sessions are generated deterministically (seeded PRNG) from the REAL hourly
 * conditions of November 2026 at Côte des Basques (Open-Meteo): surfers go out
 * in daylight when waves are surfable and wind is moderate, and each session
 * stores the real wave height / water temperature at its start.
 *
 * Exactly three data-quality problems are then planted, mimicking real-world
 * failures of a mobile app:
 *   1. a session sent twice (offline sync retry)      → DUPLICATE
 *   2. a session saved without end time nor duration  → MISSING_DATA
 *   3. a declared duration contradicting the times    → INCONSISTENT_DATA
 *
 * Usage: node src/scripts/generateSessions.js   (writes data/seed/…json)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CONDITIONS_FILE = new URL('../../data/sources/conditions-cote-des-basques-2026-11.json', import.meta.url);
export const SESSIONS_FILE = new URL('../../data/seed/sessions-cote-des-basques-2026-11.json', import.meta.url);

const SPOT = 'COTE DES BASQUES';
// Pseudonymous demo surfers: [handle, sessions-per-good-day probability, typical duration (min)]
const SURFERS = [
  ['lea.b', 0.42, 95], ['tom.e', 0.3, 80], ['inaki.z', 0.38, 75], ['maite.l', 0.26, 110],
  ['hugo.d', 0.22, 70], ['sara.k', 0.3, 90], ['jon.a', 0.34, 120], ['nina.p', 0.2, 65],
];

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n) => String(n).padStart(2, '0');
const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const addMinutes = (hhmm, min) => {
  const [h, m] = hhmm.split(':').map(Number);
  return toHHMM(h * 60 + m + min);
};
/** Paris local time in November is UTC+1. */
const parisToUtcIso = (date, hhmm, extraSeconds = 0) => {
  const d = new Date(`${date}T${hhmm}:00+01:00`);
  return new Date(d.getTime() + extraSeconds * 1000).toISOString().replace('.000Z', 'Z');
};

const surfable = (h) =>
  h.waveHeight !== null && h.windSpeed !== null && h.waveHeight >= 0.7 && h.waveHeight <= 2.8 && h.windSpeed <= 32;

export function generateSessions(conditions, seed = 2026) {
  const rand = mulberry32(seed);
  const byDay = new Map();
  for (const h of conditions.hourly) {
    const [date, time] = h.time.split('T');
    const hour = Number(time.slice(0, 2));
    if (hour < 8 || hour > 15) continue; // daylight start hours
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push({ ...h, hour });
  }

  const sessions = [];
  for (const [date, hours] of byDay) {
    const good = hours.filter(surfable);
    if (good.length === 0) continue;
    for (const [waterman, p, typical] of SURFERS) {
      if (rand() > p) continue; // one session max per surfer per day → no accidental duplicates
      const slot = good[Math.floor(rand() * good.length)];
      const startTime = `${pad(slot.hour)}:${pad([0, 15, 30, 45][Math.floor(rand() * 4)])}`;
      const duration = Math.max(40, Math.round((typical + (rand() - 0.5) * 50) / 5) * 5);
      const endTime = addMinutes(startTime, duration);
      sessions.push({
        waterman,
        spot: SPOT,
        date,
        startTime,
        endTime,
        declaredDuration: toHHMM(duration),
        waveHeight: slot.waveHeight,
        waterTemperature: slot.waterTemperature,
        submittedAt: parisToUtcIso(date, endTime, Math.floor(10 + rand() * 80) * 60),
      });
    }
  }

  const sortKey = (s) => `${s.date} ${s.startTime} ${s.waterman}`;
  sessions.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

  // --- Plant the three anomalies on fixed, explainable sessions ---------------
  // First session of `waterman` on/after `fromDate` (else their latest one), never reused.
  const used = new Set();
  const pick = (waterman, fromDate) => {
    const own = sessions.filter((s) => s.waterman === waterman && !used.has(s));
    const found = own.find((s) => s.date >= fromDate) ?? own.at(-1);
    if (!found) throw new Error(`No generated session for ${waterman} to plant an anomaly.`);
    used.add(found);
    return found;
  };

  // 1. Duplicate: inaki.z's session, re-sent 47 s later after a network retry.
  const original = pick('inaki.z', '2026-11-12');
  original.declaredDuration = '01:15';
  original.endTime = addMinutes(original.startTime, 75);
  original.submittedAt = parisToUtcIso(original.date, original.endTime, 25 * 60);
  const copy = { ...original, submittedAt: new Date(Date.parse(original.submittedAt) + 47_000).toISOString().replace('.000Z', 'Z') };
  sessions.splice(sessions.indexOf(original) + 1, 0, copy);

  // 2. Missing data: app closed before the end of the session was recorded.
  const missing = pick('maite.l', '2026-11-18');
  missing.endTime = null;
  missing.declaredDuration = null;

  // 3. Inconsistent: declared 04:30 for a 09:30 → 10:45 session (typo 01:15 → 04:30).
  const inconsistent = pick('tom.e', '2026-11-22');
  inconsistent.startTime = '09:30';
  inconsistent.endTime = '10:45';
  inconsistent.declaredDuration = '04:30';
  const nineThirty = conditions.hourly.find((h) => h.time === `${inconsistent.date}T09:00`);
  inconsistent.waveHeight = nineThirty.waveHeight;
  inconsistent.waterTemperature = nineThirty.waterTemperature;
  inconsistent.submittedAt = parisToUtcIso(inconsistent.date, '10:45', 40 * 60);

  return sessions.map((s, i) => ({ id: `SES-${String(i + 1).padStart(3, '0')}`, ...s }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const conditions = JSON.parse(readFileSync(CONDITIONS_FILE, 'utf8'));
  const sessions = generateSessions(conditions);
  const payload = {
    description:
      'Sessions de DÉMONSTRATION générées à partir des conditions réelles (Open-Meteo) de novembre 2026 à la Côte des Basques. Les surfeur·euse·s sont des pseudonymes.',
    generatedBy: 'src/scripts/generateSessions.js (seed 2026)',
    sessions,
  };
  writeFileSync(SESSIONS_FILE, JSON.stringify(payload, null, 2) + '\n');
  console.log(`${sessions.length} sessions écrites dans data/seed/.`);
}
