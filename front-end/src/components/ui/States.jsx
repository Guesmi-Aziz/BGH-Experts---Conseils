import { AlertTriangle, RotateCw } from 'lucide-react';

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="state">
      {Icon && (
        <span className="state__icon state__icon--neutral">
          <Icon size={22} aria-hidden="true" />
        </span>
      )}
      <p className="state__title">{title}</p>
      {children && <p className="state__text">{children}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Impossible de charger ces données' }) {
  return (
    <div className="state" role="alert">
      <span className="state__icon state__icon--danger">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>
      <p className="state__title">{title}</p>
      <p className="state__text">{error?.message || 'Une erreur inattendue est survenue.'}</p>
      {onRetry && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={onRetry}>
          <RotateCw size={15} aria-hidden="true" /> Réessayer
        </button>
      )}
    </div>
  );
}
