import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ToastProvider } from './components/ui/Toast';
import { EmptyState } from './components/ui/States';
import DashboardPage from './pages/Surf/DashboardPage';
import SessionsPage from './pages/Surf/SessionsPage';
import DataDetectivePage from './pages/DataDetective/DataDetectivePage';
import AnomalyPage from './pages/DataDetective/AnomalyPage';

function NotFound() {
  return (
    <div className="page">
      <div className="card">
        <EmptyState title="Page introuvable">
          <Link to="/" className="link">Retour au tableau de bord</Link>
        </EmptyState>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="sessions" element={<SessionsPage />} />
            <Route path="data-detective/:resultId" element={<DataDetectivePage />} />
            <Route path="data-detective/:resultId/anomalies/:anomalyId" element={<AnomalyPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
