import { CheckCircle2, AlertTriangle, PartyPopper, X } from 'lucide-react';

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'celebration';
  title: string;
  message: string;
}

interface ToastBannerProps {
  notices: ToastNotice[];
  onDismiss: (id: string) => void;
}

export function ToastBanner({ notices, onDismiss }: ToastBannerProps) {
  if (notices.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-20 z-50 flex flex-col gap-2.5 sm:left-auto sm:right-6 sm:w-full sm:max-w-sm md:bottom-6"
    >
      {notices.map((notice) => {
        const isError = notice.type === 'error';
        const isCelebration = notice.type === 'celebration';

        return (
          <div
            key={notice.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-4 shadow-lg transition-all duration-200 ${
              isError
                ? 'border-red-200 bg-white text-slate-900 dark:border-red-900/60 dark:bg-slate-900 dark:text-slate-100'
                : isCelebration
                  ? 'border-emerald-300 bg-emerald-950 text-white dark:border-emerald-500/50 dark:bg-emerald-950'
                  : 'border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {isError ? (
                <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
              ) : isCelebration ? (
                <PartyPopper className="h-5 w-5 text-emerald-400" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{notice.title}</p>
              <p
                className={`mt-0.5 text-xs leading-relaxed ${
                  isCelebration
                    ? 'text-emerald-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {notice.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(notice.id)}
              aria-label={`Tutup notifikasi ${notice.title}`}
              className={`rounded-lg p-1 transition-colors ${
                isCelebration
                  ? 'text-emerald-200 hover:bg-emerald-900 hover:text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
