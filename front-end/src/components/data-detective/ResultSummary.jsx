import { Calculator, CalendarClock } from 'lucide-react';
import { formatDateTime, formatValue, unitLabel } from '../../lib/format';
import { Skeleton } from '../ui/Skeleton';
import { AnimatedValue } from '../ui/AnimatedValue';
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

  const corrected = result.appliedCorrections?.length > 0;
  const progress = statistics?.anomalies ? statistics.resolved / statistics.anomalies : null;

  return (
    <section className="card result-summary" aria-labelledby="result-name">
      <div className="result-summary__main">
        <h2 id="result-name" className="result-summary__name">
          {result.name}{result.spotLabel && <span className="result-summary__where">, {result.spotLabel}</span>}
        </h2>

        <div className="result-summary__values">
          <div className="result-summary__value">
            <span className="result-summary__tag">Résultat initial</span>
            <span className="result-summary__number">{formatValue(result.originalValue, result.unit)}</span>
            <span className="result-summary__unit">{unitLabel(result, result.originalValue)}</span>
          </div>
          {typeof result.currentValue === 'number' && (
            <div className={`result-summary__value result-summary__value--current${corrected ? ' is-corrected' : ''}`}>
              <span className="result-summary__tag">
                {corrected ? `Après ${result.appliedCorrections.join(', ')}` : 'Résultat actuel'}
              </span>
              <AnimatedValue className="result-summary__number" value={result.currentValue} unit={result.unit} />
              <span className="result-summary__unit">{corrected ? 'recalculé par le serveur' : 'aucune correction appliquée'}</span>
            </div>
          )}
        </div>

        {statistics && (
          <div className="meter" aria-label={`${statistics.resolved} anomalies traitées sur ${statistics.anomalies}`}>
            <div className="meter__head">
              <span>Vérification</span>
              <span><strong>{statistics.resolved}</strong> / {statistics.anomalies} anomalies traitées</span>
            </div>
            <div className="meter__track"><span className="meter__fill" style={{ '--p': progress ?? 1 }} /></div>
          </div>
        )}

        <div className="result-summary__meta">
          <VerificationStatus result={result} statistics={statistics} />
          <span className="meta-item mono">{result.id}</span>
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
          <h3 className="result-summary__label"><Calculator size={15} aria-hidden="true" /> Règle de calcul</h3>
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
