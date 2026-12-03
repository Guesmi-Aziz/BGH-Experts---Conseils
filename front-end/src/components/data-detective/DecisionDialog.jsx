import { useEffect, useId, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Loader2 } from 'lucide-react';
import { Dialog } from '../ui/Dialog';

export const DECISION_OPTIONS = {
  ACCEPT: {
    title: 'Accepter la correction',
    icon: CheckCircle2,
    tone: 'success',
    description:
      'La correction proposée sera enregistrée comme acceptée. Cette décision est tracée dans l’historique.',
    placeholder: 'Ex. : Les deux sessions ont été reçues à 47 s d’intervalle, c’est un renvoi automatique : la session ne doit compter qu’une fois.',
    confirm: 'Confirmer l’acceptation',
  },
  REVIEW: {
    title: 'Laisser à vérifier',
    icon: Eye,
    tone: 'review',
    description:
      'Aucune correction ne sera appliquée. L’anomalie restera visible avec le statut « À vérifier ».',
    placeholder:
      'Ex. : Je préfère contacter le surfeur·euse pour confirmer la durée réelle avant de corriger.',
    confirm: 'Confirmer — laisser à vérifier',
  },
};

const MIN_LENGTH = 10;

export function DecisionDialog({ decision, anomalyId, open, onClose, onSubmit, submitting, submitError }) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const fieldId = useId();
  const option = DECISION_OPTIONS[decision];

  useEffect(() => {
    if (open) {
      setReason('');
      setTouched(false);
    }
  }, [open, decision]);

  if (!option) return null;
  const trimmed = reason.trim();
  const error = !trimmed
    ? 'La justification est obligatoire.'
    : trimmed.length < MIN_LENGTH
      ? `Merci de détailler un peu plus (au moins ${MIN_LENGTH} caractères).`
      : null;

  const handleSubmit = (event) => {
    event.preventDefault();
    setTouched(true);
    if (error || submitting) return;
    onSubmit(trimmed);
  };

  const Icon = option.icon;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={submitting}
      title={`${option.title} — ${anomalyId}`}
      description={option.description}
      icon={<Icon size={20} aria-hidden="true" />}
      tone={option.tone}
    >
      <form onSubmit={handleSubmit} noValidate>
        {submitError && (
          <div className="callout callout--danger" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <div>
              <p className="callout__title">La décision n’a pas été enregistrée</p>
              <p>{submitError.message} Votre justification est conservée, vous pouvez réessayer.</p>
            </div>
          </div>
        )}
        <div className={`field ${touched && error ? 'field--invalid' : ''}`}>
          <label htmlFor={fieldId} className="field__label">
            Justification de la décision <span aria-hidden="true" className="req">*</span>
          </label>
          <textarea
            id={fieldId}
            rows={4}
            value={reason}
            required
            data-autofocus
            disabled={submitting}
            placeholder={option.placeholder}
            aria-invalid={touched && Boolean(error)}
            aria-describedby={`${fieldId}-help`}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          <p id={`${fieldId}-help`} className={touched && error ? 'field__error' : 'field__help'}>
            {touched && error ? error : 'Obligatoire. Elle sera visible dans l’historique des décisions.'}
          </p>
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button type="submit" className={`btn btn--${option.tone === 'success' ? 'success' : 'review'}`} disabled={submitting}>
            {submitting && <Loader2 size={16} className="spin" aria-hidden="true" />}
            {submitting ? 'Enregistrement…' : option.confirm}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
