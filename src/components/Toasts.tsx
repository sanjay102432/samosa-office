import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useStore } from '../app/store';

export default function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.kind === 'success' ? <CheckCircle2 size={17} /> : t.kind === 'error' ? <XCircle size={17} /> : <Info size={17} />}
          <span>{t.message}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss notification"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}
