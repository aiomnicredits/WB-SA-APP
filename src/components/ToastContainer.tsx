import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-20 md:bottom-5 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" /> :
          t.type === 'error' ? <XCircle className="h-5 w-5 text-rose-500 shrink-0" /> :
          t.type === 'warning' ? <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" /> :
          <Info className="h-5 w-5 text-blue-500 shrink-0" />;

        const border =
          t.type === 'success' ? 'border-emerald-200' :
          t.type === 'error' ? 'border-rose-200' :
          t.type === 'warning' ? 'border-amber-200' :
          'border-blue-200';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-xl shadow-slate-900/10 ${border}`}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900">{t.title}</div>
              {t.description && <div className="mt-0.5 text-xs text-slate-500">{t.description}</div>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
