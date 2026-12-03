import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function DetectiveHeader({ backTo = '/', backLabel = 'Retour au tableau de bord', children }) {
  return (
    <header className="dd-header">
      <Link to={backTo} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> {backLabel}
      </Link>
      <div className="dd-header__row">
        <div>
          <h1 className="page-title">Data Detective</h1>
          <p className="page-subtitle">Vérifiez d’où vient un chiffre avant de le publier : sessions sources, anomalies, corrections et décisions.</p>
        </div>
        {children}
      </div>
    </header>
  );
}
