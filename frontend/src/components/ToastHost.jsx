import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const ToastHost = () => {
  const { toasts, dismissToast } = useFinance();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100vw-2rem)] sm:w-96" aria-live="polite">
      {toasts.map(t => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg bg-white ${
            t.type === 'error' ? 'border-rose-300' : 'border-emerald-300'
          }`}
        >
          {t.type === 'error'
            ? <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            : <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
          <p className="text-sm text-slate-800 font-medium flex-1">{t.message}</p>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
