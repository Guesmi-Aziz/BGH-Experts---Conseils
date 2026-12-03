import { Router } from 'express';

/** Surf app endpoints (national subject). */
export function sessionsRouter(service) {
  const r = Router();
  r.get('/spots', (_req, res) => res.json(service.listSpots()));
  r.get('/conditions', (req, res) => res.json(service.getConditions(req.query.date)));
  r.get('/sessions', (_req, res) => res.json(service.listSessions()));
  r.post('/sessions', (req, res) => res.status(201).json(service.addSession(req.body)));
  return r;
}
