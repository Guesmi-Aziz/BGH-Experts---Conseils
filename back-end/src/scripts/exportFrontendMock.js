/**
 * Writes the frontend's offline demo data from the REAL backend computations,
 * so mock mode and backend mode always show the same numbers.
 * Output: ../front-end/src/mocks/dataDetectiveMock.generated.json
 */
import { writeFileSync } from 'node:fs';
import { openDatabase } from '../db/connection.js';
import { createApp } from '../app.js';
import { seedResults } from '../db/seedData.js';

const db = openDatabase(':memory:');
const { app } = createApp({ db });
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const api = `http://localhost:${server.address().port}/api`;
const get = (p) => fetch(api + p).then((r) => r.json());
const post = (p, body) =>
  fetch(api + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

const resultId = seedResults[0].id;
const overview = await get(`/data-detective/results/${resultId}`);
const sources = await get(`/data-detective/results/${resultId}/sources`);
const { anomalies } = await get(`/data-detective/results/${resultId}/anomalies`);
const details = {};
const simulations = {};
for (const a of anomalies) {
  details[a.id] = await get(`/data-detective/anomalies/${a.id}`);
  simulations[a.id] = await post(`/data-detective/anomalies/${a.id}/simulate`, { resultId });
}
const spots = await get('/spots');
const { sessions } = await get('/sessions');
server.close();
db.close();

const out = new URL('../../../front-end/src/mocks/dataDetectiveMock.generated.json', import.meta.url);
writeFileSync(
  out,
  JSON.stringify({ generatedBy: 'back-end/src/scripts/exportFrontendMock.js', resultId, overview, sources, anomalies, details, simulations, spots, sessions }, null, 2) + '\n',
);
console.log(`Mock frontend écrit : ${anomalies.length} anomalies, ${sources.records.length} sessions.`);
