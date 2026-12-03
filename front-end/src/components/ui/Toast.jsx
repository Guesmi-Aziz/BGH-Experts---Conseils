import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);
const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (tone, title, message) => {
      const id = ++seq.current;
      setToasts((t) => [...t, { id, tone, title, message }]);
      setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 5000);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map(({ id, tone, title, message }) => {
          const Icon = ICONS[tone];
          return (
            <div key={id} className={`toast toast--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
              <Icon size={18} className="toast__icon" aria-hidden="true" />
              <div className="toast__content">
                <p className="toast__title">{title}</p>
                {message && <p className="toast__msg">{message}</p>}
              </div>
              <button type="button" className="icon-btn" onClick={() => dismiss(id)} aria-label="Fermer la notification">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
