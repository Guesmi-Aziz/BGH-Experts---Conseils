import { Calculator, CalendarClock } from 'lucide-react';
import { formatDateTime, formatValue, unitLabel } from '../../lib/format';
import { Skeleton } from '../ui/Skeleton';
import { VerificationStatus } from './VerificationStatus';

export function ResultSummary({ result, statistics, loading }) {
  if (loading && !result) {
    return (
      <section className="card result-summary" aria-busy="true">
        <Skeleton width="30%" height={14} />
        <Skeleton width="45%" height={40} />
        <Skeleton width="70%" />
      </section>
    );
  }
  if (!result) return null;

  return (
    <section className="card result-summary" aria-labelledby="result-name">
      <div className="result-summary__main">
        <p className="eyebrow">Résultat contrôlé · {result.id}</p>
        <h2 id="result-name" className="result-summary__name">{result.name}</h2>
        <p className="result-summary__value">
          <span className="result-summary__number">{formatValue(result.originalValue, result.unit)}</span>
          <span className="result-summary__unit">{unitLabel(result, result.originalValue)}</span>
          <span className="result-summary__tag">Résultat initial</span>
        </p>
        <div className="result-summary__meta">
          <VerificationStatus result={result} statistics={statistics} />
          {result.calculatedAt && (
            <span className="meta-item">
              <CalendarClock size={15} aria-hidden="true" />
              Dernière session reçue le {formatDateTime(result.calculatedAt)}
            </span>
          )}
        </div>
      </div>

      {result.calculationRule && (
        <div className="result-summary__rule">
          <p className="eyebrow"><Calculator size={14} aria-hidden="true" /> Règle de calcul</p>
          <p className="formula">{result.calculationRule}</p>
          {result.inputs?.length > 0 && (
            <dl className="inputs">
              {result.inputs.map((input) => (
                <div key={input.label} className="inputs__row">
                  <dt>{input.label}</dt>
                  <dd>{formatValue(input.value, input.unit)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </section>
  );
}
