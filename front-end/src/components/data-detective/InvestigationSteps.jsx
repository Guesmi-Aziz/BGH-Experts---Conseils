import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

/**
 * The verification journey, with each step's real state:
 * Résultat → Anomalies → Preuves → Simulation → Décision → Historique.
 * `steps`: [{ key, label, state: 'done' | 'current' | 'todo', to?, href? }]
 */
export function InvestigationSteps({ steps }) {
  return (
    <nav className="steps" aria-label="Étapes de la vérification">
      <ol>
        {steps.map((s, i) => {
          const content = (
            <>
              <span className="steps__dot" aria-hidden="true">
                {s.state === 'done' ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className="steps__label">{s.label}</span>
              {s.state === 'done' && <span className="sr-only"> (fait)</span>}
            </>
          );
          const cls = `steps__item is-${s.state}`;
          return (
            <li key={s.key} className={cls} aria-current={s.state === 'current' ? 'step' : undefined}>
              {s.to ? <Link to={s.to}>{content}</Link> : s.href ? <a href={s.href}>{content}</a> : <span>{content}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
