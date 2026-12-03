import { config } from '../config.js';
import { openDatabase } from '../db/connection.js';
import { seedDatabase } from '../db/seed.js';
import { createRepository } from '../db/repository.js';
import { createDataDetectiveService } from '../dataDetectiveService.js';

/** Resets the demo: wipes decisions/anomalies, reloads raw data, re-runs detection. */
const db = openDatabase(config.dbPath);
seedDatabase(db, { reset: true });
createDataDetectiveService(createRepository(db), db).syncAnomalies();
const counts = db.prepare(
  'SELECT (SELECT COUNT(*) FROM records) AS records, (SELECT COUNT(*) FROM anomalies) AS anomalies',
).get();
console.log(`Base réinitialisée : ${counts.records} enregistrements, ${counts.anomalies} anomalies détectées.`);
db.close();
