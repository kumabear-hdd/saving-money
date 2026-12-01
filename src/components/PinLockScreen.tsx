import React, { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';

interface PinLockScreenProps {
  onUnlock: (pin: string) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
}

export function PinLockScreen({
  onUnlock,
  isSubmitting,
  errorMessage,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    await onUnlock(pin.trim());
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Brankas SavingMoney Terkunci
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Data keuangan Anda dilindungi enkripsi AES-256-GCM. Masukkan PIN keamanan untuk
          membuka akses.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="unlock-pin"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              PIN Keamanan
            </label>
            <input
              id="unlock-pin"
              type="password"
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN Anda"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-base text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting || !pin.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <Unlock className="h-4 w-4" />
            {isSubmitting ? 'Memverifikasi...' : 'Buka Brankas'}
          </button>
        </form>
      </div>
    </div>
  );
}
