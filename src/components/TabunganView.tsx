import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, PiggyBank, ArrowUpRight, Plus } from 'lucide-react';
import {
  FinancialMetrics,
  formatIDR,
  formatPercent,
  getGoalProgress,
  parseNumericInput,
  WishlistItem,
} from '../lib/finance';

interface TabunganViewProps {
  wishlist: WishlistItem[];
  metrics: FinancialMetrics;
  isSubmitting: boolean;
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
  onPurchaseGoal: (goal: WishlistItem) => Promise<void>;
  onAddGoal: () => void;
}

export function TabunganView({
  wishlist,
  metrics,
  isSubmitting,
  onDeposit,
  onWithdraw,
  onPurchaseGoal,
  onAddGoal,
}: TabunganViewProps) {
  const activeGoals = wishlist.filter((g) => g.status === 'active');
  const [actionMode, setActionMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [selectedGoalId, setSelectedGoalId] = useState<string>(activeGoals[0]?.id || '');
  const [rawAmount, setRawAmount] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeGoals.some((g) => g.id === selectedGoalId)) {
      setSelectedGoalId(activeGoals[0]?.id || '');
    }
  }, [activeGoals, selectedGoalId]);

  const selectedGoal = activeGoals.find((g) => g.id === selectedGoalId) || activeGoals[0];
  const parsedAmount = parseNumericInput(rawAmount);
  const validAmount = !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const selectedProg = selectedGoal ? getGoalProgress(selectedGoal) : null;
  const maxDeposit = selectedProg
    ? Math.min(metrics.availableBalance, selectedProg.remaining)
    : 0;

  // Live before/after simulation numbers
  const nextAvailable =
    actionMode === 'deposit'
      ? metrics.availableBalance - validAmount
      : metrics.availableBalance + validAmount;

  const nextSaved = selectedGoal
    ? actionMode === 'deposit'
      ? selectedGoal.savedAmount + validAmount
      : selectedGoal.savedAmount - validAmount
    : 0;

  const nextRemaining = selectedGoal
    ? Math.max(0, selectedGoal.targetPrice - nextSaved)
    : 0;

  const nextProgress =
    selectedGoal && selectedGoal.targetPrice > 0
      ? Math.min(100, Math.max(0, (nextSaved / selectedGoal.targetPrice) * 100))
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedGoal) {
      setError('Tambahkan target wishlist aktif terlebih dahulu.');
      return;
    }
    if (validAmount <= 0) {
      setError('Masukkan nominal lebih dari Rp0.');
      return;
    }

    try {
      if (actionMode === 'deposit') {
        if (validAmount > metrics.availableBalance) {
          setError(
            `Saldo tersedia (${formatIDR(metrics.availableBalance)}) tidak mencukupi untuk setoran ini.`
          );
          return;
        }
        if (selectedProg && validAmount > selectedProg.remaining) {
          setError(
            `Nominal setoran tidak boleh melebihi sisa target (${formatIDR(selectedProg.remaining)}).`
          );
          return;
        }
        await onDeposit({ goalId: selectedGoal.id, amount: validAmount, description });
      } else {
        if (validAmount > selectedGoal.savedAmount) {
          setError(
            `Nominal penarikan melebihi tabungan terkumpul (${formatIDR(selectedGoal.savedAmount)}).`
          );
          return;
        }
        await onWithdraw({ goalId: selectedGoal.id, amount: validAmount, description });
      }
      setRawAmount('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses transaksi tabungan.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Interactive Deposit/Withdraw Simulator & Execution Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Alokasi Tabungan Terintegrasi
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Saldo tersedia dan tabungan target diperbarui dalam satu transaksi atomik
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Mode alokasi tabungan"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={actionMode === 'deposit'}
            onClick={() => {
              setActionMode('deposit');
              setError(null);
            }}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              actionMode === 'deposit'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Setor ke Target
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={actionMode === 'withdraw'}
            onClick={() => {
              setActionMode('withdraw');
              setError(null);
            }}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              actionMode === 'withdraw'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Tarik ke Saldo Tersedia
          </button>
        </div>

        {activeGoals.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Belum ada target wishlist aktif untuk ditabung
            </p>
            <button
              type="button"
              onClick={onAddGoal}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Target Wishlist
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="tabungan-goal-select"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Target Barang
              </label>
              <select
                id="tabungan-goal-select"
                value={selectedGoal?.id || ''}
                onChange={(e) => {
                  setSelectedGoalId(e.target.value);
                  setError(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {activeGoals.map((g) => {
                  const p = getGoalProgress(g);
                  return (
                    <option key={g.id} value={g.id}>
                      {g.name} — Terkumpul {formatIDR(g.savedAmount)} / {formatIDR(g.targetPrice)} (
                      {formatPercent(p.progress)})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tabungan-amount"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Nominal {actionMode === 'deposit' ? 'Setoran' : 'Penarikan'} (IDR)
                </label>
                {actionMode === 'deposit' && maxDeposit > 0 && (
                  <button
                    type="button"
                    onClick={() => setRawAmount(String(maxDeposit))}
                    className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Penuhi batas ({formatIDR(maxDeposit)})
                  </button>
                )}
                {actionMode === 'withdraw' && selectedGoal && selectedGoal.savedAmount > 0 && (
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
                  id="tabungan-amount"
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
                {[50000, 100000, 250000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRawAmount(String(preset))}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0"
                  >
                    {formatIDR(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="tabungan-desc"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Catatan Transaksi (Opsional)
              </label>
              <input
                id="tabungan-desc"
                type="text"
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Setoran rutin mingguan"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {/* Real-time Simulation Preview */}
            {selectedGoal && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Simulasi Dampak Transaksi
                </p>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Saldo Tersedia</span>
                    <span className="flex items-center gap-1.5 font-mono font-semibold tabular-nums">
                      <span className="text-slate-500">{formatIDR(metrics.availableBalance)}</span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span
                        className={
                          nextAvailable < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-white'
                        }
                      >
                        {formatIDR(nextAvailable)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Tabungan {selectedGoal.name}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono font-semibold tabular-nums">
                      <span className="text-slate-500">{formatIDR(selectedGoal.savedAmount)}</span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span
                        className={
                          nextSaved < 0 || nextSaved > selectedGoal.targetPrice
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {formatIDR(nextSaved)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Sisa Target · Progress
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatIDR(nextRemaining)} · {formatPercent(nextProgress)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {actionMode === 'deposit' ? (
                <PiggyBank className="h-4 w-4" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
              <span>
                {isSubmitting
                  ? 'Memproses...'
                  : actionMode === 'deposit'
                    ? 'Konfirmasi Setoran Tabungan'
                    : 'Konfirmasi Penarikan ke Saldo'}
              </span>
            </button>
          </form>
        )}
      </section>

      {/* Right: Active Goals Savings Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Dompet Tabungan per Target
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Total dana dialokasikan:{' '}
              <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatIDR(metrics.totalSavings)}
              </span>
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
            {activeGoals.length} target aktif
          </span>
        </div>

        {activeGoals.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
            Tidak ada target tabungan aktif saat ini.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {activeGoals.map((goal) => {
              const prog = getGoalProgress(goal);
              const isSelected = selectedGoal?.id === goal.id;
              return (
                <div
                  key={goal.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-emerald-500/50 bg-emerald-50/40 dark:border-emerald-500/40 dark:bg-emerald-950/30'
                      : 'border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {goal.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        Terkumpul {formatIDR(goal.savedAmount)} dari {formatIDR(goal.targetPrice)}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${
                        prog.isAchieved
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {prog.isAchieved ? 'TARGET TERCAPAI' : formatPercent(prog.progress)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                      style={{ width: `${prog.progress}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Sisa target: {formatIDR(prog.remaining)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedGoalId(goal.id)}
                        className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        Pilih
                      </button>
                      {prog.isAchieved && (
                        <button
                          type="button"
                          onClick={() => onPurchaseGoal(goal)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Sudah Dibeli
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
