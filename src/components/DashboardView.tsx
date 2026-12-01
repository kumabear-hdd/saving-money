import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Heart,
  PiggyBank,
  Plus,
  Target,
  Wallet,
} from 'lucide-react';
import {
  FinancialMetrics,
  FinancialState,
  formatIDR,
  formatPercent,
  getGoalProgress,
  TRANSACTION_CATEGORY_LABELS,
} from '../lib/finance';
import { NavTab } from './AppShell';
import { PWAInstallBanner } from './PWAInstallBanner';

interface DashboardViewProps {
  state: FinancialState;
  metrics: FinancialMetrics;
  onNavigate: (tab: NavTab) => void;
  onOpenIncome: () => void;
  onOpenDeposit: (goalId?: string) => void;
  onOpenNewGoal: () => void;
}

export function DashboardView({
  state,
  metrics,
  onNavigate,
  onOpenIncome,
  onOpenDeposit,
  onOpenNewGoal,
}: DashboardViewProps) {
  const activeGoals = state.wishlist.filter((g) => g.status === 'active');
  const recentWishlist = activeGoals.slice(0, 4);
  const recentTransactions = state.transactions.slice(0, 6);

  const totalInflow = state.initialBalance + metrics.totalIncome + metrics.totalPositiveAdjustments;
  const netSavedActive = metrics.totalSavings;
  const totalOutflow = metrics.totalExpenses;
  const maxChartAmount = Math.max(
    1,
    totalInflow,
    metrics.availableBalance,
    netSavedActive,
    totalOutflow
  );

  return (
    <div className="space-y-8">
      <PWAInstallBanner />

      {/* Top Hero Summary + Quick Actions */}
      <section className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Uang Saat Ini · Saldo Tersedia
          </p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white sm:text-4xl">
            {formatIDR(metrics.availableBalance)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Saldo awal {formatIDR(state.initialBalance)} · Pemasukan {formatIDR(metrics.totalIncome)}{' '}
            · Tabungan aktif {formatIDR(metrics.totalSavings)}
            {metrics.totalPurchased > 0
              ? ` · Pembelian selesai ${formatIDR(metrics.totalPurchased)}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenIncome}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Tambah Pemasukan
          </button>
          <button
            type="button"
            onClick={() => onOpenDeposit()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <PiggyBank className="h-4 w-4" />
            Setor Tabungan
          </button>
        </div>
      </section>

      {/* 4 KPI Metrics Strip */}
      <section aria-label="Ringkasan Metrik Keuangan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Tabungan Aktif</span>
            <PiggyBank className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatIDR(metrics.totalSavings)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dari total target {formatIDR(metrics.totalActiveTarget)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Sisa Target Pembelian</span>
            <Target className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatIDR(metrics.totalRemainingTarget)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Progress keseluruhan {formatPercent(metrics.overallProgress)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Jumlah Target Aktif</span>
            <Heart className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {metrics.activeGoalsCount} barang
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.achievedGoalsCount} siap dibeli · {metrics.purchasedGoalsCount} sudah dibeli
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pemasukan vs Pengeluaran</span>
            <Wallet className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            +{formatIDR(metrics.totalIncome)}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Pengeluaran & pembelian: {formatIDR(metrics.totalExpenses)}
          </p>
        </div>
      </section>

      {/* Overall Progress & Data Visualization Charts */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Left: Progress Keseluruhan + Alokasi per Target Wishlist */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Progress Keseluruhan Tabungan
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Perbandingan dana terkumpul dan sisa target per barang aktif
              </p>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatPercent(metrics.overallProgress)}
            </span>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
              style={{ width: `${metrics.overallProgress}%` }}
            />
          </div>

          {activeGoals.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada target wishlist aktif
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tambahkan barang impian untuk memantau grafik alokasi tabungan Anda.
              </p>
              <button
                type="button"
                onClick={onOpenNewGoal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Target Pertama
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {activeGoals.slice(0, 5).map((goal) => {
                const prog = getGoalProgress(goal);
                return (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {goal.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                        {formatIDR(goal.savedAmount)} / {formatIDR(goal.targetPrice)} (
                        {formatPercent(prog.progress)})
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          prog.isAchieved
                            ? 'bg-emerald-500'
                            : 'bg-emerald-600/90 dark:bg-emerald-500/90'
                        }`}
                        style={{ width: `${prog.progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Cashflow Visual SVG Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Visualisasi Arus Keuangan
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Distribusi dana masuk, saldo tersedia, tabungan aktif, dan pengeluaran
          </p>

          <div className="mt-6">
            <svg
              viewBox="0 0 360 190"
              role="img"
              aria-label="Grafik perbandingan arus keuangan SavingMoney"
              className="w-full overflow-visible"
            >
              {[
                { label: 'Total Dana Masuk', value: totalInflow, color: '#0f766e' },
                { label: 'Saldo Tersedia', value: metrics.availableBalance, color: '#059669' },
                { label: 'Tabungan Aktif', value: netSavedActive, color: '#10b981' },
                { label: 'Pengeluaran', value: totalOutflow, color: '#d97706' },
              ].map((bar, idx) => {
                const y = idx * 46;
                const widthPct = Math.max(2, (bar.value / maxChartAmount) * 195);
                return (
                  <g key={bar.label} transform={`translate(0, ${y})`}>
                    <text
                      x="0"
                      y="14"
                      className="fill-slate-600 text-[11px] font-medium dark:fill-slate-400"
                    >
                      {bar.label}
                    </text>
                    <rect
                      x="0"
                      y="22"
                      width="195"
                      height="10"
                      rx="5"
                      className="fill-slate-100 dark:fill-slate-800"
                    />
                    <rect
                      x="0"
                      y="22"
                      width={widthPct}
                      height="10"
                      rx="5"
                      fill={bar.color}
                    />
                    <text
                      x="360"
                      y="30"
                      textAnchor="end"
                      className="fill-slate-900 font-mono text-[11px] font-semibold dark:fill-slate-100"
                    >
                      {formatIDR(bar.value)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* Bottom 2-Column Section: Recent Wishlist & Recent Transactions */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Wishlist Barang Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentWishlist.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              Belum ada barang di wishlist Anda.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentWishlist.map((goal) => {
                const prog = getGoalProgress(goal);
                return (
                  <div
                    key={goal.id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {goal.name}
                        </p>
                        {prog.isAchieved && (
                          <CheckCircle2
                            aria-label="Target Tercapai"
                            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatIDR(goal.savedAmount)} dari {formatIDR(goal.targetPrice)} ·{' '}
                        {formatPercent(prog.progress)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={prog.isAchieved}
                      onClick={() => onOpenDeposit(goal.id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      {prog.isAchieved ? 'Tercapai' : 'Setor'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Riwayat Transaksi Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transaksi')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              Belum ada aktivitas transaksi. Mulai dengan setor tabungan atau catat pemasukan.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => {
                const isIncoming =
                  tx.category === 'income' ||
                  tx.category === 'withdrawal' ||
                  (tx.category === 'adjustment' && tx.direction === 'add');
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isIncoming
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isIncoming ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {TRANSACTION_CATEGORY_LABELS[tx.category]}
                          {tx.goalName ? ` · ${tx.goalName}` : ''}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {tx.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        isIncoming
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {isIncoming ? '+' : '-'}
                      {formatIDR(tx.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
