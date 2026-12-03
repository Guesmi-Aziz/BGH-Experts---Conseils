import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { openDatabase } from '../src/db/connection.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/db/seed.js';

let server;
let base;
let db;
let service;

before(async () => {
  db = openDatabase(':memory:');
  ({ app: server, service } = createApp({ db, corsOrigins: ['http://localhost:5173'] }));
  server = server.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api/data-detective`;
});

beforeEach(() => {
  seedDatabase(db, { reset: true });
  service.syncAnomalies();
});

after(() => {
  server.close();
  db.close();
});

const get = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
};
const post = async (path, body, raw) => {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw ?? JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

describe('overview', () => {
  test('returns computed result and statistics', async () => {
    const { status, body } = await get('/results/RESULT-001');
    assert.equal(status, 200);
    assert.equal(body.result.originalValue, 12);
    assert.equal(body.result.calculationRule, 'Places totales (48) − Réservations confirmées comptées (36)');
    assert.deepEqual(body.result.unitLabels, { singular: 'place disponible', plural: 'places disponibles' });
    assert.equal(body.result.verificationStatus, 'TO_VERIFY');
    assert.deepEqual(body.statistics, { totalRecords: 38, anomalies: 3, resolved: 0, pending: 3 });
  });

  test('unknown result → 404 with a message', async () => {
    const { status, body } = await get('/results/NOPE');
    assert.equal(status, 404);
    assert.match(body.message, /introuvable/);
  });
});

describe('anomalies', () => {
  test('list has stable ids and evidence fields', async () => {
    const { body } = await get('/results/RESULT-001/anomalies');
    assert.deepEqual(body.anomalies.map((a) => a.id), ['ANOM-001', 'ANOM-002', 'ANOM-003']);
    assert.equal(body.anomalies[0].validationRule, 'Une réservation ne doit être comptée qu’une seule fois.');
    assert.equal(body.anomalies[0].proposedCorrection, undefined);
  });

  test('detail includes correction and original data', async () => {
    const { body } = await get('/anomalies/ANOM-001');
    assert.equal(body.proposedCorrection.action, 'EXCLUDE_DUPLICATE');
    assert.deepEqual(body.originalData, { reservationId: 'R104', recordsCount: 2 });
    assert.equal(body.excludedRecordIds, undefined);
  });

  test('re-running detection keeps ids and statuses', async () => {
    await post('/anomalies/ANOM-002/decision', { decision: 'REVIEW', reason: 'À vérifier plus tard.' });
    service.syncAnomalies();
    const { body } = await get('/results/RESULT-001/anomalies');
    assert.equal(body.anomalies.length, 3);
    assert.equal(body.anomalies[1].status, 'NEEDS_REVIEW');
  });
});

describe('simulation', () => {
  for (const [id, estimated, diff] of [['ANOM-001', 13, 1], ['ANOM-002', 12, 0], ['ANOM-003', 13, 1]]) {
    test(`${id}: 12 → ${estimated}`, async () => {
      const { status, body } = await post(`/anomalies/${id}/simulate`, { resultId: 'RESULT-001' });
      assert.equal(status, 200);
      assert.equal(body.originalValue, 12);
      assert.equal(body.estimatedValue, estimated);
      assert.equal(body.difference, diff);
      assert.equal(body.isSimulation, true);
      assert.ok(body.explanation.length > 20);
    });
  }

  test('does not change anything', async () => {
    await post('/anomalies/ANOM-001/simulate', { resultId: 'RESULT-001' });
    const { body } = await get('/anomalies/ANOM-001');
    assert.equal(body.status, 'PENDING');
    const overview = await get('/results/RESULT-001');
    assert.equal(overview.body.result.currentValue, 12);
  });

  test('wrong resultId → 400', async () => {
    const { status } = await post('/anomalies/ANOM-001/simulate', { resultId: 'RESULT-999' });
    assert.equal(status, 400);
  });
});

describe('decisions', () => {
  test('ACCEPT records history, updates stats and current value, keeps original', async () => {
    const res = await post('/anomalies/ANOM-001/decision', { decision: 'ACCEPT', reason: '  Doublon confirmé.  ' });
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ACCEPTED');
    assert.equal(res.body.reason, 'Doublon confirmé.');

    const { body } = await get('/results/RESULT-001');
    assert.equal(body.result.originalValue, 12);
    assert.equal(body.result.currentValue, 13);
    assert.deepEqual(body.statistics, { totalRecords: 38, anomalies: 3, resolved: 1, pending: 2 });

    const history = await get('/results/RESULT-001/history');
    assert.equal(history.body.history.length, 1);
    assert.deepEqual(
      (({ anomalyId, decision, previousStatus, newStatus, user }) => ({ anomalyId, decision, previousStatus, newStatus, user }))(history.body.history[0]),
      { anomalyId: 'ANOM-001', decision: 'ACCEPT', previousStatus: 'PENDING', newStatus: 'ACCEPTED', user: 'Analyste' },
    );

    const sources = await get('/results/RESULT-001/sources');
    assert.equal(sources.body.records.length, 38, 'source records are never removed');
  });

  test('REVIEW → NEEDS_REVIEW, and can still be accepted afterwards', async () => {
    const r1 = await post('/anomalies/ANOM-001/decision', { decision: 'REVIEW', reason: 'Je dois vérifier.' });
    assert.equal(r1.body.status, 'NEEDS_REVIEW');
    const r2 = await post('/anomalies/ANOM-001/decision', { decision: 'ACCEPT', reason: 'Vérifié, doublon.' });
    assert.equal(r2.status, 201);
    const history = await get('/results/RESULT-001/history');
    assert.deepEqual(history.body.history.map((h) => h.newStatus), ['ACCEPTED', 'NEEDS_REVIEW']);
  });

  test('validation errors', async () => {
    assert.equal((await post('/anomalies/ANOM-001/decision', { decision: 'ACCEPT', reason: '   ' })).status, 400);
    assert.equal((await post('/anomalies/ANOM-001/decision', { decision: 'MAYBE', reason: 'ok ok ok' })).status, 400);
    assert.equal((await post('/anomalies/ANOM-404/decision', { decision: 'ACCEPT', reason: 'ok ok ok' })).status, 404);
    const malformed = await post('/anomalies/ANOM-001/decision', null, '{not json');
    assert.equal(malformed.status, 400);
    assert.match(malformed.body.message, /JSON/);
  });

  test('a final decision cannot be overwritten → 409', async () => {
    await post('/anomalies/ANOM-003/decision', { decision: 'ACCEPT', reason: 'Annulation confirmée.' });
    const again = await post('/anomalies/ANOM-003/decision', { decision: 'REVIEW', reason: 'Changement d’avis.' });
    assert.equal(again.status, 409);
    const history = await get('/results/RESULT-001/history');
    assert.equal(history.body.history.length, 1);
  });
});

test('CORS preflight is allowed for the frontend origin', async () => {
  const res = await fetch(`${base}/anomalies/ANOM-001/decision`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});
