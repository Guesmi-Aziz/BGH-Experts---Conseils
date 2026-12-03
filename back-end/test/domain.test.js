import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { computeExposure } from '../src/domain/calculation.js';
import { detectAnomalies } from '../src/domain/detection.js';
import { humanDuration, minutesBetween, parseHHMM } from '../src/domain/time.js';
import { conditions, seedSessions } from '../src/db/seedData.js';
import { generateSessions, SESSIONS_FILE } from '../src/scripts/generateSessions.js';

test('time helpers', () => {
  assert.equal(parseHHMM('01:15'), 75);
  assert.equal(parseHHMM('1:5'), null);
  assert.equal(parseHHMM(null), null);
  assert.equal(minutesBetween('09:30', '10:45'), 75);
  assert.equal(humanDuration(4265), '71 h 05');
  assert.equal(humanDuration(-75), '−1 h 15');
  assert.equal(humanDuration(45, { signed: true }), '+45 min');
});

test('the committed demo sessions are exactly what the generator produces', () => {
  const committed = JSON.parse(readFileSync(SESSIONS_FILE, 'utf8')).sessions;
  assert.deepEqual(generateSessions(conditions), committed);
});

test('exposure is computed from declared durations: 71 h 05 over 45 sessions', () => {
  assert.equal(seedSessions.length, 46);
  assert.deepEqual(computeExposure(seedSessions), {
    exposureMinutes: 4265,
    countedSessions: 45,
    sessionsWithoutDuration: 1,
    averageMinutes: 95,
  });
});

test('detection finds exactly the three planted anomalies, in order', () => {
  const found = detectAnomalies(seedSessions);
  assert.deepEqual(
    found.map((f) => [f.type, f.affectedRecords, f.correction.effect]),
    [
      ['DUPLICATE', ['SES-013', 'SES-014'], { exclude: ['SES-014'], overrides: {} }],
      ['MISSING_DATA', ['SES-046'], { exclude: [], overrides: { 'SES-046': 85 } }],
      ['INCONSISTENT_DATA', ['SES-032'], { exclude: [], overrides: { 'SES-032': 75 } }],
    ],
  );
  assert.match(found[0].explanation, /47 secondes/);
});

const base = { spot: 'X', date: '2026-11-02', startTime: '10:00', submittedAt: '2026-11-02T11:00:00Z' };

test('missing duration with known times is filled from the times, not estimated', () => {
  const [f] = detectAnomalies([{ ...base, id: 'A', waterman: 'a', endTime: '11:10', declaredDuration: null }]);
  assert.equal(f.correction.action, 'FILL_FROM_TIMES');
  assert.deepEqual(f.correction.effect.overrides, { A: 70 });
});

test('a declared duration within tolerance is not flagged; end before start is', () => {
  assert.equal(detectAnomalies([{ ...base, id: 'A', waterman: 'a', endTime: '11:10', declaredDuration: '01:00' }]).length, 0);
  const [f] = detectAnomalies([{ ...base, id: 'B', waterman: 'b', endTime: '09:00', declaredDuration: '01:00' }]);
  assert.equal(f.type, 'INCONSISTENT_DATA');
  assert.equal(f.correction.action, 'FLAG_FOR_COMPLETION');
});

test('same surfer, same day, different start time is not a duplicate', () => {
  const s = (id, startTime) => ({ ...base, id, waterman: 'a', startTime, endTime: null, declaredDuration: '01:00' });
  assert.equal(detectAnomalies([s('A', '09:00'), s('B', '15:00')]).length, 0);
});
