import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, Database, FlaskConical, SearchCheck, Waves } from 'lucide-react';
import { isMockApi } from '../../services/dataDetectiveApi';
import { DEFAULT_RESULT_ID as RESULT_ID } from '../../services/config';

export function AppLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <a href="#main" className="skip-link">Aller au contenu</a>
      <header className="topbar">
        <div className="topbar__inner">
          <NavLink to="/" className="brand" aria-label="Accueil — SurfLog">
            <span className="brand__name">SurfLog</span>
            <span className="brand__sub">Carnet de sessions pour Surfrider</span>
          </NavLink>
          <nav className="nav" aria-label="Navigation principale">
            <NavLink to="/" end className="nav__link">
              <BarChart3 size={16} aria-hidden="true" /> <span>Tableau de bord</span>
            </NavLink>
            <NavLink to={`/data-detective/${RESULT_ID}`} className="nav__link">
              <SearchCheck size={16} aria-hidden="true" /> <span>Data Detective</span>
            </NavLink>
            <NavLink to="/sessions" className="nav__link">
              <Waves size={16} aria-hidden="true" /> <span>Mes sessions</span>
            </NavLink>
          </nav>
          {isMockApi ? (
            <span className="env-pill env-pill--demo" title="Hors ligne : instantané exporté du backend, ajout de session désactivé.">
              <FlaskConical size={14} aria-hidden="true" /> <span>Mode démo hors ligne</span>
            </span>
          ) : (
            <span className="env-pill" title="Données lues en direct depuis l’API (Express + SQLite).">
              <Database size={14} aria-hidden="true" /> <span>API · SQLite</span>
            </span>
          )}
        </div>
      </header>
      <main id="main" className="main">
        {/* Keyed on the path: each screen fades in once when navigated to. */}
        <div key={pathname} className="route">
          <Outlet />
        </div>
      </main>
      <footer className="footer">
        <p>
          Sessions : données de <strong>démonstration</strong> (pseudonymes), générées à partir de conditions réelles.
          Conditions de mer et météo :{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0).
          Sites et classement des eaux de baignade :{' '}
          <a href="https://www.data.gouv.fr/datasets/qualite-des-sites-de-baignade-1/" target="_blank" rel="noreferrer">
            data.gouv.fr — Qualité des sites de baignade
          </a>{' '}
          (TACCT, Licence Ouverte 2.0).
        </p>
      </footer>
    </div>
  );
}
