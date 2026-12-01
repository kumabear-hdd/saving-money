import React, { useEffect, useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, PiggyBank, SlidersHorizontal } from 'lucide-react';
import {
  FinancialMetrics,
  formatIDR,
  formatPercent,
  getGoalProgress,
  INCOME_CATEGORIES,
  IncomeCategory,
  parseNumericInput,
  WishlistItem,
} from '../lib/finance';

export type TransactionModalMode = 'income' | 'deposit' | 'withdraw' | 'adjustment';

interface TransactionModalProps {
  isOpen: boolean;
  initialMode?: TransactionModalMode;
  initialGoalId?: string;
  wishlist: WishlistItem[];
  metrics: FinancialMetrics;
  isSubmitting: boolean;
  onClose: () => void;
  onAddIncome: (params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description: string;
  }) => Promise<void>;
  onDeposit: (params: {
    goalId: string;
    amount: number;
    description: string;
  }) => Promise<void>;
  onWithdraw: (params: {
    goalId: string;
    amount: number;
    description: string;
  }) => Promise<void>;
  onAdjust: (params: {
    direction: 'add' | 'subtract';
    amount: number;
    description: string;
  }) => Promise<void>;
}

const MODE_TABS: Array<{ id: TransactionModalMode; label: string }> = [
  { id: 'deposit', label: 'Setor Tabungan' },
  { id: 'income', label: 'Uang Masuk' },
  { id: 'withdraw', label: 'Tarik Tabungan' },
  { id: 'adjustment', label: 'Penyesuaian' },
];

export function TransactionModal({
  isOpen,
  initialMode = 'deposit',
  initialGoalId,
  wishlist,
  metrics,
  isSubmitting,
  onClose,
  onAddIncome,
  onDeposit,
  onWithdraw,
  onAdjust,
}: TransactionModalProps) {
  const activeGoals = wishlist.filter((g) => g.status === 'active');
  const getDefaultGoalId = (targetMode: TransactionModalMode, preferredGoalId?: string) => {
    if (preferredGoalId && activeGoals.some((g) => g.id === preferredGoalId)) {
      return preferredGoalId;
    }
    if (targetMode === 'deposit') {
      return (
        activeGoals.find((g) => g.savedAmount < g.targetPrice)?.id ||
        activeGoals[0]?.id ||
        ''
      );
    }
    if (targetMode === 'withdraw') {
      return (
        activeGoals.find((g) => g.savedAmount > 0)?.id ||
        activeGoals[0]?.id ||
        ''
      );
    }
    return activeGoals[0]?.id || '';
  };

  const [mode, setMode] = useState<TransactionModalMode>(initialMode);
  const [goalId, setGoalId] = useState<string>(() =>
    getDefaultGoalId(initialMode, initialGoalId)
  );
  const [rawAmount, setRawAmount] = useState('');
  const [incomeCategory, setIncomeCategory] = useState<IncomeCategory>('Gaji');
  const [adjustDirection, setAdjustDirection] = useState<'add' | 'subtract'>('subtract');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setGoalId(getDefaultGoalId(initialMode, initialGoalId));
    setRawAmount('');
    setDescription('');
    setError(null);
  }, [isOpen, initialMode, initialGoalId]);

  if (!isOpen) return null;

  const selectedGoal = activeGoals.find((g) => g.id === goalId) || activeGoals[0];
  const parsedAmount = parseNumericInput(rawAmount);
  const validAmount = !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const selectedGoalProgress = selectedGoal ? getGoalProgress(selectedGoal) : null;
  const maxDepositForSelected = selectedGoalProgress
    ? Math.min(metrics.availableBalance, selectedGoalProgress.remaining)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (validAmount <= 0) {
      setError('Masukkan nominal transaksi lebih dari Rp0.');
      return;
    }

    try {
      if (mode === 'income') {
        await onAddIncome({
          amount: validAmount,
          incomeCategory,
          description,
        });
      } else if (mode === 'deposit') {
        if (!selectedGoal) {
          setError('Tambahkan target wishlist aktif terlebih dahulu sebelum menabung.');
          return;
        }
        if (validAmount > metrics.availableBalance) {
          setError(`Nominal setoran melebihi saldo tersedia (${formatIDR(metrics.availableBalance)}).`);
          return;
        }
        if (selectedGoalProgress && validAmount > selectedGoalProgress.remaining) {
          setError(`Nominal setoran melebihi sisa target (${formatIDR(selectedGoalProgress.remaining)}).`);
          return;
        }
        await onDeposit({
          goalId: selectedGoal.id,
          amount: validAmount,
          description,
        });
      } else if (mode === 'withdraw') {
        if (!selectedGoal) {
          setError('Pilih target tabungan terlebih dahulu.');
          return;
        }
        if (validAmount > selectedGoal.savedAmount) {
          setError(`Nominal penarikan melebihi tabungan terkumpul (${formatIDR(selectedGoal.savedAmount)}).`);
          return;
        }
        await onWithdraw({
          goalId: selectedGoal.id,
          amount: validAmount,
          description,
        });
      } else {
        if (adjustDirection === 'subtract' && validAmount > metrics.availableBalance) {
          setError(`Saldo tersedia (${formatIDR(metrics.availableBalance)}) tidak boleh menjadi negatif.`);
          return;
        }
        await onAdjust({
          direction: adjustDirection,
          amount: validAmount,
          description,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    }
  };

  const projectedBalance =
    mode === 'income'
      ? metrics.availableBalance + validAmount
      : mode === 'deposit'
        ? metrics.availableBalance - validAmount
        : mode === 'withdraw'
          ? metrics.availableBalance + validAmount
          : adjustDirection === 'add'
            ? metrics.availableBalance + validAmount
            : metrics.availableBalance - validAmount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="tx-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Catat Transaksi Keuangan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saldo tersedia saat ini:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-200">
                {formatIDR(metrics.availableBalance)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal transaksi"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div
            role="tablist"
            aria-label="Jenis transaksi"
            className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4 dark:bg-slate-800"
          >
            {MODE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                }}
                className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {mode === 'income' && (
            <div>
              <label
                htmlFor="tx-income-cat"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Kategori Pemasukan
              </label>
              <select
                id="tx-income-cat"
                value={incomeCategory}
                onChange={(e) => setIncomeCategory(e.target.value as IncomeCategory)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(mode === 'deposit' || mode === 'withdraw') && (
            <div>
              <label
                htmlFor="tx-goal-select"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Pilih Target Wishlist
              </label>
              {activeGoals.length === 0 ? (
                <p className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                  Belum ada target wishlist aktif. Tambahkan barang impian Anda di menu Wishlist
                  terlebih dahulu.
                </p>
              ) : (
                <select
                  id="tx-goal-select"
                  value={selectedGoal?.id || ''}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {activeGoals.map((goal) => {
                    const p = getGoalProgress(goal);
                    return (
                      <option key={goal.id} value={goal.id}>
                        {goal.name} (Terkumpul {formatIDR(goal.savedAmount)} · Sisa{' '}
                        {formatIDR(p.remaining)})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          )}

          {mode === 'adjustment' && (
            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Jenis Penyesuaian Saldo
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustDirection('subtract')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    adjustDirection === 'subtract'
                      ? 'border-red-500 bg-red-50 text-red-700 dark:border-red-500/70 dark:bg-red-950/50 dark:text-red-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  Pengeluaran / Kurangi Saldo
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustDirection('add')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    adjustDirection === 'add'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  Tambah Saldo
                </button>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="tx-amount"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Nominal (IDR)
              </label>
              {mode === 'deposit' && selectedGoalProgress && maxDepositForSelected > 0 && (
                <button
                  type="button"
                  onClick={() => setRawAmount(String(maxDepositForSelected))}
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Isi maksimal ({formatIDR(maxDepositForSelected)})
                </button>
              )}
              {mode === 'withdraw' && selectedGoal && selectedGoal.savedAmount > 0 && (
                <button
                  type="button"
                  onClick={() => setRawAmount(String(selectedGoal.savedAmount))}
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Tarik semua ({formatIDR(selectedGoal.savedAmount)})
                </button>
              )}
            </div>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                required
                value={rawAmount}
                onChange={(e) => setRawAmount(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="50000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 font-mono text-base font-semibold tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {[50000, 100000, 200000, 500000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRawAmount(String(preset))}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 whitespace-nowrap shrink-0"
                >
                  {formatIDR(preset)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Catatan / Deskripsi (Opsional)
            </label>
            <input
              id="tx-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={160}
              placeholder={
                mode === 'income'
                  ? 'Contoh: Gaji bulanan atau bonus proyek'
                  : mode === 'deposit'
                    ? 'Contoh: Sisihkan uang jajan minggu ini'
                    : 'Keterangan transaksi'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Live impact preview */}
          {validAmount > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Estimasi Saldo Tersedia</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    projectedBalance < 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {formatIDR(projectedBalance)}
                </span>
              </div>
              {mode === 'deposit' && selectedGoal && (
                <div className="mt-1.5 flex items-center justify-between border-t border-slate-200 pt-1.5 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400">
                    Progress {selectedGoal.name}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatPercent(
                      ((selectedGoal.savedAmount + validAmount) / selectedGoal.targetPrice) * 100
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || ((mode === 'deposit' || mode === 'withdraw') && !selectedGoal)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {mode === 'income' ? (
                <ArrowDownLeft className="h-4 w-4" />
              ) : mode === 'deposit' ? (
                <PiggyBank className="h-4 w-4" />
              ) : mode === 'withdraw' ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : (
                <SlidersHorizontal className="h-4 w-4" />
              )}
              <span>{isSubmitting ? 'Memproses...' : 'Simpan Transaksi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
