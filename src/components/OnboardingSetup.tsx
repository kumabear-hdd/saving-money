import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Sparkles, Lock } from 'lucide-react';
import { formatIDR, parseNumericInput } from '../lib/finance';

interface OnboardingSetupProps {
  onInitialize: (params: {
    initialBalance?: number;
    userName?: string;
    pin?: string;
    seedDemo?: boolean;
  }) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
}

const PRESET_AMOUNTS = [500000, 1000000, 2500000, 5000000];

export function OnboardingSetup({
  onInitialize,
  isSubmitting,
  errorMessage,
}: OnboardingSetupProps) {
  const [userName, setUserName] = useState('');
  const [rawAmount, setRawAmount] = useState('500000');
  const [enablePin, setEnablePin] = useState(false);
  const [pin, setPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const parsedAmount = parseNumericInput(rawAmount);
  const displayAmount = Number.isNaN(parsedAmount) ? 0 : parsedAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setLocalError('Masukkan nominal saldo awal yang valid (minimal Rp0).');
      return;
    }

    if (enablePin && pin.trim().length < 4) {
      setLocalError('PIN keamanan minimal 4 karakter.');
      return;
    }

    await onInitialize({
      initialBalance: parsedAmount,
      userName: userName.trim() || 'Pengguna SavingMoney',
      pin: enablePin ? pin.trim() : undefined,
      seedDemo: false,
    });
  };

  const handleSeedDemo = async () => {
    setLocalError(null);
    await onInitialize({ seedDemo: true });
  };

  const activeError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto grid w-full max-w-5xl gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left column: Value proposition & financial formula clarity */}
        <div className="lg:col-span-5">
          <p className="text-sm font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
            SavingMoney
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl [text-wrap:balance]">
            Atur saldo pribadi dan wujudkan wishlist Anda tanpa salah hitung.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Sebelum memulai, tentukan saldo awal yang Anda pegang saat ini. Setiap setoran
            tabungan akan memindahkan dana secara akurat ke target barang impian Anda.
          </p>

          <div className="mt-8 space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Enkripsi AES-256-GCM di Sisi Server
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Seluruh saldo, target wishlist, dan riwayat transaksi tersimpan terenkripsi secara persisten.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Transaksi Atomik Anti-Ganda
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Saldo tersedia tidak pernah negatif dan setoran tidak bisa melebihi sisa target.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Setup form */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Konfigurasi Saldo Awal
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Langkah pertama · Terenkripsi otomatis
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">Saldo Tersedia</p>
                <p className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatIDR(displayAmount)}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="onboarding-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nama Pemilik Akun (Opsional)
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Contoh: Daffa Pratama"
                  maxLength={60}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-emerald-400 dark:focus:bg-slate-800"
                />
              </div>

              <div>
                <label
                  htmlFor="onboarding-balance"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Uang Awal yang Dimiliki (IDR)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                    Rp
                  </span>
                  <input
                    id="onboarding-balance"
                    type="text"
                    inputMode="numeric"
                    required
                    value={rawAmount}
                    onChange={(e) => setRawAmount(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="500000"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 font-mono text-base font-semibold tabular-nums text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-emerald-400 dark:focus:bg-slate-800"
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {PRESET_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRawAmount(String(preset))}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition whitespace-nowrap shrink-0 ${
                        displayAmount === preset
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {formatIDR(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="onboarding-pin-toggle"
                    className="cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    Aktifkan PIN Keamanan Brankas (Opsional)
                  </label>
                  <input
                    id="onboarding-pin-toggle"
                    type="checkbox"
                    checked={enablePin}
                    onChange={(e) => setEnablePin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                </div>
                {enablePin && (
                  <div className="mt-3">
                    <label
                      htmlFor="onboarding-pin"
                      className="block text-xs text-slate-600 dark:text-slate-400"
                    >
                      PIN / Kata Sandi (4–24 karakter)
                    </label>
                    <input
                      id="onboarding-pin"
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Masukkan PIN keamanan"
                      maxLength={24}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>

              {activeError && (
                <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
                  {activeError}
                </p>
              )}

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSeedDemo}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Muat Contoh Simulasi
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Mulai Kelola Keuangan'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
