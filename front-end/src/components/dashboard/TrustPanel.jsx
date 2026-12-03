import { Link } from 'react-router-dom';
import { ArrowRight, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { ANOMALY_STATUSES, lookup } from '../../lib/labels';
import { getVerificationStatus } from '../data-detective/VerificationStatus';
import { Skeleton } from '../ui/Skeleton';

const STATE = {
  TO_VERIFY: { icon: ShieldAlert, tone: 'warning', title: 'À vérifier', lead: 'Ce résultat n’est pas encore fiable.' },
  VERIFIED: { icon: ShieldCheck, tone: 'success', title: 'Vérifié', lead: 'Toutes les anomalies détectées ont été traitées.' },
  UNKNOWN: { icon: ShieldQuestion, tone: 'neutral', title: 'Statut inconnu', lead: 'Le statut de vérification n’est pas disponible.' },
};
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/**
 * "Can we trust this number?" — data-consistency status of the result, built
 * only from backend statistics and anomaly statuses. Deliberately says nothing
 * about water quality: it is about the reliability of the records.
 */
export function TrustPanel({ result, statistics, anomalies, detectiveHref }) {
  const status = getVerificationStatus(result, statistics);
  const s = STATE[status];
  const Icon = s.icon;
  const loading = !statistics;

  return (
    <section className={`trust trust--${s.tone}`} aria-labelledby="trust-title">
      <header className="trust__head">
        <h2 id="trust-title" className="eyebrow">Fiabilité des données</h2>
        <span className="trust__scope">Contrôle de cohérence des sessions</span>
      </header>

      <p className="trust__status">
        <span className="trust__icon"><Icon size={20} aria-hidden="true" /></span>
        <span>
          <span className="trust__title">{loading ? <Skeleton width={120} height={22} /> : s.title}</span>
          <span className="trust__lead">{loading ? <Skeleton width={200} /> : s.lead}</span>
        </span>
      </p>

      {statistics && (
        <div className="trust__progress">
          <div className="trust__progress-head">
            <span>Anomalies traitées</span>
            <strong>{statistics.resolved} / {statistics.anomalies}</strong>
          </div>
          {anomalies?.length > 0 ? (
            <ol className="segbar" aria-label="Statut de chaque anomalie">
              {anomalies.map((a) => (
                <li key={a.id} className={`segbar__seg segbar__seg--${a.status}`} title={`${a.id} — ${lookup(ANOMALY_STATUSES, a.status).label}`}>
                  <span className="sr-only">{a.id} : {lookup(ANOMALY_STATUSES, a.status).label}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="segbar segbar--empty" aria-hidden="true" />
          )}
        </div>
      )}

      {statistics && statistics.pending > 0 && (
        <p className="trust__why">
          <strong>{plural(statistics.anomalies, 'anomalie détectée', 'anomalies détectées')}</strong> sur{' '}
          {plural(statistics.totalRecords, 'session source', 'sessions sources')} : doublon, donnée manquante ou durée
          incohérente faussent la somme. Tant que {statistics.pending > 1 ? `ces ${statistics.pending} anomalies ne sont pas traitées` : 'cette anomalie n’est pas traitée'}, le chiffre affiché ne doit pas être publié tel quel.
        </p>
      )}
      {statistics && statistics.pending === 0 && statistics.anomalies > 0 && (
        <p className="trust__why">Chaque décision est justifiée et tracée dans l’historique.</p>
      )}

      <Link to={detectiveHref} className="trust__link">
        Ouvrir Data Detective <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
