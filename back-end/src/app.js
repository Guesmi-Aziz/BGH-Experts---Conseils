import cors from 'cors';
import express from 'express';
import { createRepository } from './db/repository.js';
import { seedDatabase } from './db/seed.js';
import { createDataDetectiveService } from './dataDetectiveService.js';
import { createSessionService } from './sessionService.js';
import { HttpError } from './errors.js';
import { dataDetectiveRouter } from './routes/dataDetective.js';
import { sessionsRouter } from './routes/sessions.js';

/** Builds the Express app on an open database. Seeds it if empty and runs detection. */
export function createApp({ db, corsOrigins = [] }) {
  seedDatabase(db);
  const repo = createRepository(db);
  const service = createDataDetectiveService(repo, db);
  service.syncAnomalies();
  // New sessions are checked immediately, like a real data-quality pipeline would.
  const sessions = createSessionService(repo, { onSessionAdded: () => service.syncAnomalies() });

  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', sessionsRouter(sessions));
  app.use('/api/data-detective', dataDetectiveRouter(service));

  app.use((req, res) => res.status(404).json({ message: `Route introuvable : ${req.method} ${req.path}` }));

  // Every error is returned as JSON { message } (the frontend displays it as is).
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Corps de requête JSON invalide.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Requête trop volumineuse.' });
    console.error(err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  });

  return { app, service };
}
