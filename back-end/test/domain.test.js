import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeAvailablePlaces } from '../src/domain/calculation.js';
import { detectAnomalies } from '../src/domain/detection.js';
import { seedRecords, seedResults } from '../src/db/seedData.js';

const result = seedResults[0];

test('original result is computed from raw data: 48 − 36 = 12', () => {
  const calc = computeAvailablePlaces(result, seedRecords);
  assert.equal(seedRecords.length, 38);
  assert.deepEqual(calc, { totalPlaces: 48, countedReservations: 36, availablePlaces: 12 });
});

test('detection finds exactly the three seeded anomalies, in order', () => {
  const found = detectAnomalies(seedRecords);
  assert.deepEqual(
    found.map((f) => [f.type, f.affectedRecords]),
    [
      ['DUPLICATE', ['REC-101', 'REC-102']],
      ['MISSING_DATA', ['REC-117']],
      ['INCONSISTENT_DATA', ['REC-133']],
    ],
  );
  assert.deepEqual(found[0].correction.excludedRecordIds, ['REC-102']);
  assert.deepEqual(found[1].correction.excludedRecordIds, []);
  assert.deepEqual(found[2].highlightedFields, ['status', 'cancelledAt']);
});

test('a genuinely cancelled reservation is not flagged', () => {
  const records = [{ id: 'A', reservationId: 'R1', date: '2026-12-01', status: 'CANCELLED', cancelledAt: '2026-11-01' }];
  assert.equal(detectAnomalies(records).length, 0);
});

test('duplicate where only one copy is confirmed excludes nothing', () => {
  const records = [
    { id: 'A', reservationId: 'R1', date: '2026-12-01', status: 'CONFIRMED', cancelledAt: null },
    { id: 'B', reservationId: 'R1', date: '2026-12-01', status: 'CANCELLED', cancelledAt: '2026-11-01' },
  ];
  const [dup] = detectAnomalies(records);
  assert.equal(dup.severity, 'MEDIUM');
  assert.deepEqual(dup.correction.excludedRecordIds, []);
});

test('missing status and reservation id are both reported', () => {
  const records = [{ id: 'A', reservationId: '', date: '2026-12-01', status: null, cancelledAt: null }];
  const [f] = detectAnomalies(records);
  assert.equal(f.type, 'MISSING_DATA');
  assert.deepEqual(f.highlightedFields, ['reservationId', 'status']);
});
