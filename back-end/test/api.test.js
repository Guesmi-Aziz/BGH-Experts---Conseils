import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { openDatabase } from '../src/db/connection.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/db/seed.js';

const RESULT = 'EXPO-CDB-2026-11';
let server;
let root;
let db;
let service;

before(async () => {
  db = openDatabase(':memory:');
  let app;
  ({ app, service } = createApp({ db, corsOrigins: ['http://localhost:5173'] }));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  root = `http://localhost:${server.address().port}/api`;
});

beforeEach(() => {
  seedDatabase(db, { reset: true });
  service.syncAnomalies();
});

after(() => {
  server.close();
  db.close();
});

const call = async (method, path, body, raw) => {
  const res = await fetch(root + path, {
    method,
    headers: body !== undefined || raw ? { 'Content-Type': 'application/json' } : {},
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  return { status: res.status, body: await res.json() };
};
const dd = (path) => `/data-detective${path}`;

describe('overview', () => {
  test('returns the computed exposure and statistics', async () => {
    const { status, body } = await call('GET', dd(`/results/${RESULT}`));
    assert.equal(status, 200);
    assert.equal(body.result.originalValue, 4265);
    assert.equal(body.result.unit, 'minutes');
    assert.equal(body.result.spotLabel, 'Côte des Basques');
    assert.match(body.result.calculationRule, /45 sessions \(1 session sans durée non comptée\)/);
    assert.equal(body.result.verificationStatus, 'TO_VERIFY');
    assert.deepEqual(body.statistics, { totalRecords: 46, anomalies: 3, resolved: 0, pending: 3 });
  });

  test('daily breakdown covers the period and adds up to the displayed value', async () => {
    const { body } = await call('GET', dd(`/results/${RESULT}`));
    const { daily } = body.result;
    assert.equal(daily.length, 30);
    assert.equal(daily[0].date, '2026-11-01');
    assert.equal(daily.reduce((sum, d) => sum + d.minutes, 0), body.result.originalValue);
    assert.equal(daily.reduce((sum, d) => sum + d.sessions, 0), body.statistics.totalRecords);
    assert.deepEqual(daily.flatMap((d) => d.anomalies.map((a) => a.id)).sort(), ['ANOM-001', 'ANOM-002', 'ANOM-003']);
  });

  test('unknown result → 404 with a message', async () => {
    const { status, body } = await call('GET', dd('/results/NOPE'));
    assert.equal(status, 404);
    assert.match(body.message, /introuvable/);
  });
});

describe('sources and anomalies', () => {
  test('sources carry the column definitions', async () => {
    const { body } = await call('GET', dd(`/results/${RESULT}/sources`));
    assert.equal(body.records.length, 46);
    assert.deepEqual(body.fields.map((f) => f.key).slice(0, 3), ['id', 'waterman', 'date']);
  });

  test('list has stable ids; detail has correction but no internal effect', async () => {
    const { body } = await call('GET', dd(`/results/${RESULT}/anomalies`));
    assert.deepEqual(body.anomalies.map((a) => a.id), ['ANOM-001', 'ANOM-002', 'ANOM-003']);
    const detail = await call('GET', dd('/anomalies/ANOM-001'));
    assert.equal(detail.body.proposedCorrection.action, 'EXCLUDE_DUPLICATE');
    assert.equal(detail.body.effect, undefined);
  });
});

describe('simulation', () => {
  for (const [id, estimated, diff] of [['ANOM-001', 4190, -75], ['ANOM-002', 4350, 85], ['ANOM-003', 4070, -195]]) {
    test(`${id}: 4265 → ${estimated}`, async () => {
      const { status, body } = await call('POST', dd(`/anomalies/${id}/simulate`), { resultId: RESULT });
      assert.equal(status, 200);
      assert.equal(body.originalValue, 4265);
      assert.equal(body.estimatedValue, estimated);
      assert.equal(body.difference, diff);
      assert.equal(body.isSimulation, true);
      assert.equal(body.metrics[0].unit, 'minutes');
    });
  }

  test('does not change anything', async () => {
    await call('POST', dd('/anomalies/ANOM-001/simulate'), { resultId: RESULT });
    assert.equal((await call('GET', dd('/anomalies/ANOM-001'))).body.status, 'PENDING');
    assert.equal((await call('GET', dd(`/results/${RESULT}`))).body.result.currentValue, 4265);
  });

  test('wrong resultId → 400', async () => {
    assert.equal((await call('POST', dd('/anomalies/ANOM-001/simulate'), { resultId: 'X' })).status, 400);
  });
});

describe('decisions', () => {
  test('ACCEPT updates status, stats, current value and history; sessions stay untouched', async () => {
    const res = await call('POST', dd('/anomalies/ANOM-001/decision'), { decision: 'ACCEPT', reason: '  Doublon confirmé.  ' });
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ACCEPTED');
    assert.equal(res.body.reason, 'Doublon confirmé.');

    const { body } = await call('GET', dd(`/results/${RESULT}`));
    assert.equal(body.result.originalValue, 4265);
    assert.equal(body.result.currentValue, 4190);
    assert.deepEqual(body.statistics, { totalRecords: 46, anomalies: 3, resolved: 1, pending: 2 });

    const history = (await call('GET', dd(`/results/${RESULT}/history`))).body.history;
    assert.equal(history.length, 1);
    assert.equal(history[0].previousStatus, 'PENDING');
    assert.equal(history[0].newStatus, 'ACCEPTED');
    assert.equal((await call('GET', dd(`/results/${RESULT}/sources`))).body.records.length, 46);
  });

  test('REVIEW → NEEDS_REVIEW, then can still be accepted', async () => {
    assert.equal((await call('POST', dd('/anomalies/ANOM-001/decision'), { decision: 'REVIEW', reason: 'À vérifier.' })).body.status, 'NEEDS_REVIEW');
    assert.equal((await call('POST', dd('/anomalies/ANOM-001/decision'), { decision: 'ACCEPT', reason: 'Vérifié.' })).status, 201);
  });

  test('validation errors and conflicts', async () => {
    assert.equal((await call('POST', dd('/anomalies/ANOM-001/decision'), { decision: 'ACCEPT', reason: '  ' })).status, 400);
    assert.equal((await call('POST', dd('/anomalies/ANOM-001/decision'), { decision: 'MAYBE', reason: 'ok' })).status, 400);
    assert.equal((await call('POST', dd('/anomalies/ANOM-404/decision'), { decision: 'ACCEPT', reason: 'ok' })).status, 404);
    const malformed = await call('POST', dd('/anomalies/ANOM-001/decision'), undefined, '{not json');
    assert.equal(malformed.status, 400);
    assert.match(malformed.body.message, /JSON/);
    await call('POST', dd('/anomalies/ANOM-003/decision'), { decision: 'ACCEPT', reason: 'Saisie erronée.' });
    assert.equal((await call('POST', dd('/anomalies/ANOM-003/decision'), { decision: 'REVIEW', reason: 'Non.' })).status, 409);
  });
});

describe('surf app sessions', () => {
  const session = { waterman: 'demo.jury', spot: 'COTE DES BASQUES', date: '2026-11-25', startTime: '10:00', endTime: '11:30', declaredDuration: '01:30' };

  test('spots come from the official bathing-site dataset', async () => {
    const { body } = await call('GET', '/spots');
    const cdb = body.spots.find((s) => s.name === 'COTE DES BASQUES');
    assert.equal(cdb.label, 'Côte des Basques');
    assert.equal(cdb.officialQuality, 'Excellent');
    assert.equal(body.source.license, 'Licence Ouverte 2.0');
  });

  test('a new session gets real conditions and changes the verified result', async () => {
    const res = await call('POST', '/sessions', session);
    assert.equal(res.status, 201);
    assert.equal(res.body.session.id, 'SES-047');
    assert.equal(typeof res.body.session.waveHeight, 'number');
    assert.equal((await call('GET', dd(`/results/${RESULT}`))).body.result.originalValue, 4265 + 90);
  });

  test('sending the same session twice is detected as a new duplicate', async () => {
    await call('POST', '/sessions', session);
    await call('POST', '/sessions', session);
    const { body } = await call('GET', dd(`/results/${RESULT}/anomalies`));
    assert.equal(body.anomalies.length, 4);
    assert.deepEqual(body.anomalies[3].affectedRecords, ['SES-047', 'SES-048']);
  });

  test('invalid session → 400 listing what is wrong', async () => {
    const { status, body } = await call('POST', '/sessions', { ...session, startTime: '25h', spot: 'Nowhere' });
    assert.equal(status, 400);
    assert.match(body.message, /spot valide/);
    assert.match(body.message, /heure de début/);
  });
});

test('CORS preflight is allowed for the frontend origin', async () => {
  const res = await fetch(`${root}/data-detective/anomalies/ANOM-001/decision`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});
