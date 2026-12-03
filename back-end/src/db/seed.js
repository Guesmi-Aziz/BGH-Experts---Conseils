import { transaction } from './connection.js';
import { seedRecords, seedResults } from './seedData.js';

/** Loads the raw demo inputs. With `reset`, wipes everything first (statuses, history). */
export function seedDatabase(db, { reset = false } = {}) {
  transaction(db, () => {
    if (reset) db.exec('DELETE FROM decisions; DELETE FROM anomalies; DELETE FROM records; DELETE FROM results;');
    const hasData = db.prepare('SELECT COUNT(*) AS n FROM results').get().n > 0;
    if (hasData) return;

    const insertResult = db.prepare(`
      INSERT INTO results (id, name, description, unit, unit_singular, unit_plural, total_places, calculated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of seedResults) {
      insertResult.run(r.id, r.name, r.description, r.unit, r.unitSingular, r.unitPlural, r.totalPlaces, r.calculatedAt);
    }
    const insertRecord = db.prepare(`
      INSERT INTO records (id, result_id, position, reservation_id, date, status, cancelled_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    seedRecords.forEach((r, i) => {
      insertRecord.run(r.id, r.resultId, i, r.reservationId, r.date, r.status, r.cancelledAt);
    });
  });
}
