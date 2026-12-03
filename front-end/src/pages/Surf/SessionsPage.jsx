import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Waves } from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { sessionsApi } from '../../services/sessionsApi';
import { isMockApi } from '../../services/dataDetectiveApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';
import { formatDate, formatDateTime } from '../../lib/format';
import { useToast } from '../../components/ui/Toast';
import { EmptyState, ErrorState } from '../../components/ui/States';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { Badge } from '../../components/ui/Badge';

const EMPTY = {
  waterman: '',
  spot: 'COTE DES BASQUES',
  date: '2026-11-28',
  startTime: '',
  endTime: '',
  declaredDuration: '',
};

function SessionForm({ spots, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { session } = await sessionsApi.addSession(form);
      toast.success('Session envoyée', `${session.id} enregistrée et transmise au contrôle Data Detective.`);
      onSaved();
      // Values are kept on purpose: sending again reproduces a real double submission.
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card panel session-form" onSubmit={submit} noValidate>
      <h2 className="panel__title"><Plus size={18} aria-hidden="true" /> Ajouter une session</h2>
      <p className="panel__subtitle">
        Remplace la fiche papier : date, lieu, heures et durée de baignade. Le contrôle Data Detective porte sur
        la Côte des Basques en novembre 2026.
      </p>
      {isMockApi && (
        <p className="callout callout--info">L’ajout de session nécessite le backend (mode démo hors ligne en lecture seule).</p>
      )}
      {error && <p className="callout callout--danger" role="alert">{error.message}</p>}
      <div className="form-grid">
        <label className="field">
          <span className="field__label">Pseudo <span className="req" aria-hidden="true">*</span></span>
          <input value={form.waterman} onChange={set('waterman')} required placeholder="ex. demo.jury" autoComplete="off" />
        </label>
        <label className="field">
          <span className="field__label">Spot <span className="req" aria-hidden="true">*</span></span>
          <select value={form.spot} onChange={set('spot')}>
            {(spots ?? []).map((s) => <option key={s.name} value={s.name}>{s.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Date <span className="req" aria-hidden="true">*</span></span>
          <input type="date" value={form.date} onChange={set('date')} required />
        </label>
        <label className="field">
          <span className="field__label">Heure de début <span className="req" aria-hidden="true">*</span></span>
          <input type="time" value={form.startTime} onChange={set('startTime')} required />
        </label>
        <label className="field">
          <span className="field__label">Heure de fin</span>
          <input type="time" value={form.endTime} onChange={set('endTime')} />
        </label>
        <label className="field">
          <span className="field__label">Durée de baignade (hh:mm)</span>
          <input value={form.declaredDuration} onChange={set('declaredDuration')} placeholder="01:30" inputMode="numeric" pattern="\d{1,2}:\d{2}" />
        </label>
      </div>
      <div className="session-form__actions">
        <p className="field__help">Les conditions de mer (Open-Meteo) sont ajoutées automatiquement par le serveur.</p>
        <button type="submit" className="btn btn--primary" disabled={saving || isMockApi}>
          {saving ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Waves size={16} aria-hidden="true" />}
          {saving ? 'Envoi…' : 'Envoyer la session'}
        </button>
      </div>
    </form>
  );
}

export default function SessionsPage() {
  const spots = useAsync(() => sessionsApi.getSpots().then((r) => r.spots), []);
  const sessions = useAsync(() => sessionsApi.getSessions().then((r) => r.sessions), []);
  const labelOf = useMemo(
    () => Object.fromEntries((spots.data ?? []).map((s) => [s.name, s.label])),
    [spots.data],
  );

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow"><Waves size={14} aria-hidden="true" /> Après la session</p>
          <h1 className="page-title">Mes sessions</h1>
          <p className="page-subtitle">
            Chaque session alimente les données de Surfrider.{' '}
            <Link className="link" to={`/data-detective/${RESULT_ID}`}>Voir le contrôle de qualité</Link>
          </p>
        </div>
      </header>

      <SessionForm spots={spots.data} onSaved={sessions.reload} />

      <section className="card panel">
        <h2 className="panel__title">Sessions reçues {sessions.data && <span className="tabs__count">{sessions.data.length}</span>}</h2>
        {sessions.error && !sessions.data ? (
          <ErrorState error={sessions.error} onRetry={sessions.reload} />
        ) : sessions.loading && !sessions.data ? (
          <SkeletonRows rows={5} columns={6} />
        ) : !sessions.data?.length ? (
          <EmptyState icon={Waves} title="Aucune session pour le moment" />
        ) : (
          <div className="table-wrap table-wrap--scroll">
            <table className="table table--data">
              <caption className="sr-only">Sessions reçues</caption>
              <thead>
                <tr>
                  <th scope="col">Session</th>
                  <th scope="col">Date</th>
                  <th scope="col">Spot</th>
                  <th scope="col">Surfeur·euse</th>
                  <th scope="col">Horaires</th>
                  <th scope="col">Durée déclarée</th>
                  <th scope="col">Vagues</th>
                  <th scope="col">Eau</th>
                  <th scope="col">Reçue le</th>
                </tr>
              </thead>
              <tbody>
                {sessions.data.map((s) => (
                  <tr key={s.id}>
                    <td className="mono">
                      {s.id} {s.origin === 'app' && <Badge tone="info">nouvelle</Badge>}
                    </td>
                    <td>{formatDate(s.date)}</td>
                    <td>{labelOf[s.spot] ?? s.spot}</td>
                    <td>{s.waterman}</td>
                    <td>{s.startTime?.replace(':', 'h')} → {s.endTime ? s.endTime.replace(':', 'h') : <span className="missing">—</span>}</td>
                    <td>{s.declaredDuration ?? <span className="missing">—</span>}</td>
                    <td>{s.waveHeight != null ? `${s.waveHeight} m` : '—'}</td>
                    <td>{s.waterTemperature != null ? `${s.waterTemperature} °C` : '—'}</td>
                    <td className="muted small">{formatDateTime(s.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
