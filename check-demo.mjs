#!/usr/bin/env node
/**
 * Vérification de bout en bout de la démo SurfLog × Data Detective.
 *
 * À lancer quand le backend et le frontend tournent :
 *   node check-demo.mjs            lecture seule : ne modifie rien
 *   node check-demo.mjs --write    rejoue aussi le scénario complet (décision + double envoi)
 *                                  → modifie la base : relancer `npm run seed` dans back-end/ ensuite
 *
 * Options : --api=http://localhost:3000/api  --front=http://localhost:5173  --no-front
 * Code de sortie 0 si tout passe, 1 sinon.
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const API = arg('api', 'http://localhost:3000/api').replace(/\/+$/, '');
const FRONT = arg('front', 'http://localhost:5173').replace(/\/+$/, '');
const WRITE = process.argv.includes('--write');
const CHECK_FRONT = !process.argv.includes('--no-front');
const RESULT = 'EXPO-CDB-2026-11';
// Valeurs de la démo juste après `npm run seed`
const FRESH = { original: 4265, sessions: 46, anomalies: 3, sim: { 'ANOM-001': 4190, 'ANOM-002': 4350, 'ANOM-003': 4070 } };

let passed = 0;
let failed = 0;
let warned = 0;
const ok = (msg) => { passed++; console.log(`  \x1b[32m✔\x1b[0m ${msg}`); };
const ko = (msg) => { failed++; console.log(`  \x1b[31m✘ ${msg}\x1b[0m`); };
const warn = (msg) => { warned++; console.log(`  \x1b[33m! ${msg}\x1b[0m`); };
const check = (cond, msg, detail = '') => (cond ? ok(msg) : ko(detail ? `${msg} (${detail})` : msg));
const section = (title) => console.log(`\n\x1b[1m${title}\x1b[0m`);
const hm = (min) => `${Math.floor(Math.abs(min) / 60)} h ${String(Math.abs(min) % 60).padStart(2, '0')}`;

async function call(method, path, body, { raw, headers } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: json, headers: res.headers };
}
const dd = (p) => `/data-detective${p}`;

async function main() {
  console.log(`API : ${API}${CHECK_FRONT ? `   Frontend : ${FRONT}` : ''}   Mode : ${WRITE ? 'scénario complet (--write)' : 'lecture seule'}`);

  // ---------------------------------------------------------------- backend
  section('1. Backend');
  try {
    const { status, body } = await call('GET', '/health');
    check(status === 200 && body?.status === 'ok', 'Le backend répond sur /health');
  } catch (e) {
    ko(`Backend injoignable sur ${API} — lancez \`npm start\` dans back-end/ (${e.cause?.code ?? e.message})`);
    return;
  }

  // ---------------------------------------------------------------- result
  section('2. Résultat affiché (tableau de bord)');
  const { status: os, body: overview } = await call('GET', dd(`/results/${RESULT}`));
  check(os === 200, `GET /results/${RESULT} → 200`, `reçu ${os}`);
  if (os !== 200) return;
  const r = overview.result;
  const stats = overview.statistics;
  check(Number.isInteger(r.originalValue) && r.unit === 'minutes', `Valeur initiale en minutes : ${hm(r.originalValue)} dans l’eau`);
  check(Boolean(r.calculationRule), 'La règle de calcul est fournie');
  check(Array.isArray(r.inputs) && r.inputs.length >= 3, 'Les données du calcul sont fournies (sessions comptées, sans durée, moyenne)');
  if (Array.isArray(r.daily)) {
    const sum = r.daily.reduce((s, d) => s + d.minutes, 0);
    check(r.daily.length === 30, 'Le détail par jour couvre les 30 jours de novembre', `${r.daily.length} jours`);
    check(sum === r.originalValue, 'La somme des jours est égale au chiffre affiché', `${sum} ≠ ${r.originalValue}`);
  } else {
    ko('Champ `daily` absent : le backend tourne avec une ancienne version, redémarrez-le');
  }
  const fresh = r.originalValue === FRESH.original && stats.anomalies === FRESH.anomalies && stats.resolved === 0;
  if (fresh) ok('Base dans l’état de démo initial (71 h 05, 3 anomalies, aucune décision)');
  else warn(`Base modifiée depuis le dernier seed (${hm(r.originalValue)}, ${stats.anomalies} anomalies, ${stats.resolved} traitées) — \`npm run seed\` pour repartir de zéro`);
  check(stats.pending + stats.resolved === stats.anomalies, 'Statistiques cohérentes (en attente + traitées = détectées)');

  // ---------------------------------------------------------------- sources
  section('3. Données sources');
  const { body: src } = await call('GET', dd(`/results/${RESULT}/sources`));
  check(Array.isArray(src?.records) && src.records.length === stats.totalRecords, `${src?.records?.length} sessions sources, comme annoncé dans les statistiques`);
  check(Array.isArray(src?.fields) && src.fields.some((f) => f.key === 'submittedAt'), 'Les colonnes (fields) sont décrites par le backend');
  const ids = new Set(src.records.map((s) => s.id));

  // ---------------------------------------------------------------- anomalies
  section('4. Anomalies, preuves et simulations');
  const { body: list } = await call('GET', dd(`/results/${RESULT}/anomalies`));
  const anomalies = list?.anomalies ?? [];
  check(anomalies.length === stats.anomalies, `${anomalies.length} anomalies listées`);
  const types = new Set(anomalies.map((a) => a.type));
  for (const t of ['DUPLICATE', 'MISSING_DATA', 'INCONSISTENT_DATA']) check(types.has(t), `Au moins une anomalie de type ${t}`);

  for (const a of anomalies) {
    const { status, body: detail } = await call('GET', dd(`/anomalies/${a.id}`));
    const evidence = (detail?.affectedRecords ?? []).every((id) => ids.has(id));
    check(status === 200 && detail.explanation && detail.proposedCorrection && evidence,
      `${a.id} (${a.type}) : explication, correction proposée, preuves présentes dans les sources`);
    const { status: ss, body: sim } = await call('POST', dd(`/anomalies/${a.id}/simulate`), { resultId: RESULT });
    if (ss !== 200) { ko(`${a.id} : simulation → ${ss}`); continue; }
    const coherent = sim.isSimulation === true && sim.originalValue === r.originalValue && sim.estimatedValue - sim.originalValue === sim.difference;
    check(coherent, `${a.id} : simulation ${hm(sim.originalValue)} → ${hm(sim.estimatedValue)} (${sim.difference < 0 ? '−' : '+'}${hm(sim.difference)})`);
    if (fresh && FRESH.sim[a.id] !== undefined) {
      check(sim.estimatedValue === FRESH.sim[a.id], `${a.id} : valeur estimée attendue ${hm(FRESH.sim[a.id])}`);
    }
  }
  const after = await call('GET', dd(`/results/${RESULT}`));
  check(after.body.result.originalValue === r.originalValue && after.body.statistics.resolved === stats.resolved,
    'Simuler ne modifie rien (valeur et statuts inchangés)');

  // ---------------------------------------------------------------- history & errors
  section('5. Historique et erreurs');
  const { status: hs, body: hist } = await call('GET', dd(`/results/${RESULT}/history`));
  check(hs === 200 && Array.isArray(hist?.history), `Historique disponible (${hist?.history?.length ?? 0} décision(s))`);
  const e404 = await call('GET', dd('/results/INCONNU'));
  check(e404.status === 404 && typeof e404.body?.message === 'string', 'Résultat inconnu → 404 avec message');
  const pendingOne = anomalies.find((a) => a.status === 'PENDING' || a.status === 'TO_REVIEW');
  if (pendingOne) {
    const noReason = await call('POST', dd(`/anomalies/${pendingOne.id}/decision`), { decision: 'ACCEPT', reason: '   ' });
    check(noReason.status === 400, 'Décision sans justification → 400 (refusée)', `reçu ${noReason.status}`);
  }
  const badJson = await call('POST', dd('/anomalies/ANOM-001/decision'), undefined, { raw: '{oops', headers: { 'Content-Type': 'application/json' } });
  check(badJson.status === 400, 'JSON invalide → 400');
  const badSession = await call('POST', '/sessions', { spot: 'COTE DES BASQUES' });
  check(badSession.status === 400, 'Session incomplète → 400 (rien n’est enregistré)');

  // ---------------------------------------------------------------- app data
  section('6. Application surf');
  const { body: spots } = await call('GET', '/spots');
  const cdb = spots?.spots?.find((s) => s.name === 'COTE DES BASQUES');
  check(Boolean(cdb?.officialQuality), `Spot Côte des Basques avec classement officiel : ${cdb?.officialQuality}`);
  const { body: sessions } = await call('GET', '/sessions');
  check(Array.isArray(sessions?.sessions) && sessions.sessions.length >= FRESH.sessions, `${sessions?.sessions?.length} sessions dans l’application`);

  // ---------------------------------------------------------------- frontend
  if (CHECK_FRONT) {
    section('7. Frontend');
    const pre = await fetch(`${API}/health`, { method: 'OPTIONS', headers: { Origin: FRONT, 'Access-Control-Request-Method': 'POST' } });
    check(pre.headers.get('access-control-allow-origin') === FRONT, `CORS : le backend accepte les appels depuis ${FRONT}`);
    try {
      const page = await fetch(FRONT);
      const html = await page.text();
      check(page.ok && html.includes('id="root"'), `Le frontend répond sur ${FRONT}`);
    } catch {
      ko(`Frontend injoignable sur ${FRONT} — lancez \`npm run dev\` dans front-end/`);
    }
    const envFile = fileURLToPath(new URL('./front-end/.env', import.meta.url));
    if (!existsSync(envFile)) {
      ko('front-end/.env absent : le frontend tourne en « Mode démo hors ligne »');
    } else {
      const env = Object.fromEntries(readFileSync(envFile, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => l.split('=').map((x) => x.trim())));
      check(env.VITE_USE_MOCK === 'false', 'front-end/.env : VITE_USE_MOCK=false (pas de mode hors ligne)', `valeur : ${env.VITE_USE_MOCK ?? 'absente'}`);
      check((env.VITE_API_URL ?? '').replace(/\/+$/, '') === API, `front-end/.env : VITE_API_URL=${API}`, `valeur : ${env.VITE_API_URL ?? 'absente'}`);
      console.log('    (après toute modification de .env, redémarrer `npm run dev`)');
    }
  }

  // ---------------------------------------------------------------- full scenario
  if (!WRITE) {
    console.log('\n  Scénario avec écriture non joué. Pour le jouer : node check-demo.mjs --write (puis npm run seed).');
    return;
  }
  section('8. Scénario complet : double envoi → anomalie → décision');
  const before = (await call('GET', dd(`/results/${RESULT}`))).body;
  const pseudo = `test.${Date.now().toString(36)}`;
  const session = { waterman: pseudo, spot: 'COTE DES BASQUES', date: '2026-11-28', startTime: '09:00', endTime: '10:30', declaredDuration: '01:30' };
  const first = await call('POST', '/sessions', session);
  const second = await call('POST', '/sessions', session);
  check(first.status === 201 && second.status === 201, `Même session envoyée deux fois (${first.body?.session?.id ?? first.body?.id}, ${second.body?.session?.id ?? second.body?.id})`);
  const mid = (await call('GET', dd(`/results/${RESULT}`))).body;
  check(mid.result.originalValue === before.result.originalValue + 180, `Le chiffre affiché compte les deux envois : ${hm(before.result.originalValue)} → ${hm(mid.result.originalValue)}`);
  check(mid.statistics.anomalies === before.statistics.anomalies + 1, 'Une nouvelle anomalie est détectée immédiatement');
  const newList = (await call('GET', dd(`/results/${RESULT}/anomalies`))).body.anomalies;
  const dup = newList.find((a) => a.type === 'DUPLICATE' && !anomalies.some((o) => o.id === a.id));
  check(Boolean(dup), `Nouvelle anomalie de type doublon : ${dup?.id}`);
  if (!dup) return;
  const sim = (await call('POST', dd(`/anomalies/${dup.id}/simulate`), { resultId: RESULT })).body;
  check(sim.difference === -90, `Simulation : impact −1 h 30`, `reçu ${sim.difference}`);
  const dec = await call('POST', dd(`/anomalies/${dup.id}/decision`), { decision: 'ACCEPT', reason: 'Test automatique : double envoi de la même session.' });
  check(dec.status === 201 && dec.body?.success === true, 'Correction acceptée avec justification → 201');
  const again = await call('POST', dd(`/anomalies/${dup.id}/decision`), { decision: 'REVIEW', reason: 'Deuxième décision' });
  check(again.status === 409, 'Une anomalie déjà acceptée ne peut pas être redécidée → 409');
  const end = (await call('GET', dd(`/results/${RESULT}`))).body;
  check(end.result.originalValue === mid.result.originalValue, 'Le résultat initial reste visible (non modifié)');
  check(end.result.currentValue === mid.result.currentValue - 90, `Valeur corrigée recalculée : ${hm(end.result.currentValue)}`);
  const h = (await call('GET', dd(`/results/${RESULT}/history`))).body.history;
  check(h.some((x) => x.anomalyId === dup.id && x.decision === 'ACCEPT' && x.reason.startsWith('Test automatique')), 'La décision et son motif sont dans l’historique');
  console.log('\n  \x1b[33mLa base a été modifiée : lancez `npm run seed` dans back-end/ avant la présentation.\x1b[0m');
}

main()
  .catch((e) => ko(`Erreur inattendue : ${e.stack ?? e}`))
  .finally(() => {
    console.log(`\n${failed === 0 ? '\x1b[32m' : '\x1b[31m'}${passed} réussi(s), ${failed} échec(s)${warned ? `, ${warned} avertissement(s)` : ''}\x1b[0m`);
    process.exitCode = failed === 0 ? 0 : 1;
  });
