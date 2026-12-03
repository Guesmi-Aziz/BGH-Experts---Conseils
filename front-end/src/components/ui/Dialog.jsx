import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible modal based on the native <dialog> element (focus trap, Esc,
 * inert background are provided by the browser).
 */
export function Dialog({ open, onClose, title, description, icon, tone = 'info', children, footer, busy }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      el.querySelector('[data-autofocus]')?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  const handleCancel = (event) => {
    event.preventDefault();
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={handleCancel}
      onClick={(e) => e.target === ref.current && !busy && onClose()}
      aria-labelledby="dialog-title"
      aria-describedby={description ? 'dialog-desc' : undefined}
    >
      {open && (
        <div className="dialog__panel">
          <header className="dialog__header">
            {icon && <span className={`dialog__icon dialog__icon--${tone}`}>{icon}</span>}
            <div>
              <h2 id="dialog-title" className="dialog__title">{title}</h2>
              {description && <p id="dialog-desc" className="dialog__desc">{description}</p>}
            </div>
            <button
              type="button"
              className="icon-btn dialog__close"
              onClick={onClose}
              disabled={busy}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </header>
          <div className="dialog__body">{children}</div>
          {footer && <footer className="dialog__footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
