import { CheckCircle2, Clock, Database, SearchCheck } from 'lucide-react';
import { formatNumber } from '../../lib/format';
import { Skeleton } from '../ui/Skeleton';

const CARDS = [
  { key: 'totalRecords', label: 'Enregistrements sources', icon: Database, tone: 'info' },
  { key: 'anomalies', label: 'Anomalies détectées', icon: SearchCheck, tone: 'danger' },
  { key: 'resolved', label: 'Anomalies résolues', icon: CheckCircle2, tone: 'success' },
  { key: 'pending', label: 'En attente de décision', icon: Clock, tone: 'warning' },
];

export function StatisticsCards({ statistics, loading }) {
  return (
    <section className="stats" aria-label="Statistiques de vérification">
      {CARDS.map(({ key, label, icon: Icon, tone }) => (
        <div key={key} className="card stat">
          <span className={`stat__icon stat__icon--${tone}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
          <div>
            <p className="stat__label">{label}</p>
            {loading && !statistics ? (
              <Skeleton width={48} height={26} />
            ) : (
              <p className="stat__value">{formatNumber(statistics?.[key])}</p>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
