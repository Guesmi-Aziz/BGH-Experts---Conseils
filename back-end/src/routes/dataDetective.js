import { Router } from 'express';

export function dataDetectiveRouter(service) {
  const r = Router();

  r.get('/results/:resultId', (req, res) => res.json(service.getOverview(req.params.resultId)));
  r.get('/results/:resultId/sources', (req, res) => res.json(service.getSources(req.params.resultId)));
  r.get('/results/:resultId/anomalies', (req, res) => res.json(service.listAnomalies(req.params.resultId)));
  r.get('/results/:resultId/history', (req, res) => res.json(service.getHistory(req.params.resultId)));

  r.get('/anomalies/:anomalyId', (req, res) => res.json(service.getAnomaly(req.params.anomalyId)));

  r.post('/anomalies/:anomalyId/simulate', (req, res) =>
    res.json(service.simulate(req.params.anomalyId, req.body?.resultId)),
  );

  r.post('/anomalies/:anomalyId/decision', (req, res) => {
    const { decision, reason, user } = req.body ?? {};
    const payload = service.decide(req.params.anomalyId, {
      decision,
      reason,
      user: user ?? req.get('X-User'),
    });
    res.status(201).json(payload);
  });

  return r;
}
