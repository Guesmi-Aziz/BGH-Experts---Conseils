import { BookOpenCheck, Lightbulb, Wrench } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import { RECORD_FIELDS } from '../../lib/labels';
import { AnomalyStatusBadge, AnomalyTypeLabel, SeverityBadge } from './Badges';

export function AnomalyInfo({ anomaly }) {
  const rows = [
    ['Identifiant', <span className="mono strong">{anomaly.id}</span>],
    ['Type', <AnomalyTypeLabel type={anomaly.type} />],
    ['Gravité', <SeverityBadge severity={anomaly.severity} />],
    ['Statut', <AnomalyStatusBadge status={anomaly.status} />],
    ['Détectée le', formatDateTime(anomaly.detectedAt) ?? 'Non communiqué'],
    [
      'Enregistrements concernés',
      <div className="chips">{anomaly.affectedRecords?.map((r) => <code key={r} className="chip">{r}</code>)}</div>,
    ],
  ];
  return (
    <section className="card panel" aria-labelledby="info-title">
      <h2 id="info-title" className="panel__title">Informations</h2>
      <dl className="kv">
        {rows.map(([k, v]) => (
          <div className="kv__row" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function WhyDetected({ anomaly }) {
  const fields = anomaly.highlightedFields?.map((f) => RECORD_FIELDS[f] ?? f);
  return (
    <section className="card panel" aria-labelledby="why-title">
      <h2 id="why-title" className="panel__title">
        <Lightbulb size={18} aria-hidden="true" /> Pourquoi cette anomalie a-t-elle été détectée ?
      </h2>
      <div className="rule">
        <p className="rule__label"><BookOpenCheck size={15} aria-hidden="true" /> Règle de validation</p>
        <p className="rule__text">{anomaly.validationRule ?? 'Règle non communiquée par le serveur.'}</p>
      </div>
      {anomaly.explanation && <p className="panel__text">{anomaly.explanation}</p>}
      {fields?.length > 0 && (
        <p className="panel__hint">
          Champ{fields.length > 1 ? 's' : ''} en cause : <strong>{fields.join(', ')}</strong> (surligné{fields.length > 1 ? 's' : ''} ci-dessous)
        </p>
      )}
    </section>
  );
}

export function ProposedCorrection({ correction }) {
  return (
    <section className="card panel panel--accent" aria-labelledby="fix-title">
      <h2 id="fix-title" className="panel__title">
        <Wrench size={18} aria-hidden="true" /> Correction proposée
      </h2>
      {correction ? (
        <>
          <p className="panel__lead">{correction.description}</p>
          {correction.action && <code className="chip chip--muted">{correction.action}</code>}
          <p className="panel__hint">
            Proposition du système de contrôle — elle n’est appliquée qu’après votre validation.
          </p>
        </>
      ) : (
        <p className="panel__text">Aucune correction automatique n’est proposée pour cette anomalie.</p>
      )}
    </section>
  );
}
