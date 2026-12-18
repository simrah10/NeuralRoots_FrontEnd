import { Link } from 'react-router-dom';
import { Sprout, AlertCircle } from 'lucide-react';

export function EmptyState({ title, description, actionLabel, actionTo, onAction }) {
  return (
    <div className="state-box">
      <div className="state-icon">
        <Sprout size={26} />
      </div>
      <h3>{title}</h3>
      <p className="text-sm" style={{ maxWidth: 420 }}>
        {description}
      </p>
      {actionTo ? (
        <Link to={actionTo} className="btn btn-primary mt-2">
          {actionLabel}
        </Link>
      ) : onAction ? (
        <button type="button" className="btn btn-primary mt-2" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', description, onRetry }) {
  return (
    <div className="state-box" role="alert">
      <div className="state-icon" style={{ backgroundColor: 'var(--color-danger-soft)', color: 'var(--color-danger)' }}>
        <AlertCircle size={26} />
      </div>
      <h3>{title}</h3>
      <p className="text-sm" style={{ maxWidth: 420 }}>
        {description}
      </p>
      {onRetry && (
        <button type="button" className="btn btn-outline mt-2" onClick={onRetry}>
          Try Again
        </button>
      )}
    </div>
  );
}

export function LoadingState({ message = 'Calculating best market options...' }) {
  return (
    <div className="state-box" aria-live="polite">
      <div className="spinner" />
      <p className="font-semibold text-forest">{message}</p>
      <p className="text-xs text-light">Comparing sample prices, transport, loading, fees, and spoilage.</p>
    </div>
  );
}
