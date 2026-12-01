import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Pencil,
  PiggyBank,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  formatIDR,
  formatPercent,
  getGoalProgress,
  WishlistItem,
} from '../lib/finance';

type WishlistFilter = 'all' | 'active' | 'achieved' | 'purchased';

interface WishlistViewProps {
  wishlist: WishlistItem[];
  onAddGoal: () => void;
  onEditGoal: (goal: WishlistItem) => void;
  onDeleteGoal: (goal: WishlistItem) => Promise<void>;
  onViewDetail: (goal: WishlistItem) => void;
  onDepositGoal: (goalId: string) => void;
  onPurchaseGoal: (goal: WishlistItem) => Promise<void>;
}

const FILTER_OPTIONS: Array<{ id: WishlistFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'active', label: 'Sedang Menabung' },
  { id: 'achieved', label: 'Target Tercapai' },
  { id: 'purchased', label: 'Sudah Dibeli' },
];

export function WishlistView({
  wishlist,
  onAddGoal,
  onEditGoal,
  onDeleteGoal,
  onViewDetail,
  onDepositGoal,
  onPurchaseGoal,
}: WishlistViewProps) {
  const [filter, setFilter] = useState<WishlistFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = wishlist.filter((goal) => {
    const prog = getGoalProgress(goal);
    if (filter === 'active') return goal.status === 'active' && !prog.isAchieved;
    if (filter === 'achieved') return prog.isAchieved;
    if (filter === 'purchased') return goal.status === 'purchased';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Filter status wishlist"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
        >
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                filter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onAddGoal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Tambah Target Barang
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <ShoppingBag className="h-9 w-9 text-slate-400" />
          <h2 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
            {wishlist.length === 0
              ? 'Daftar Wishlist Masih Kosong'
              : 'Tidak Ada Target pada Filter Ini'}
          </h2>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Tambahkan barang impian beserta harga targetnya, lalu sisihkan tabungan secara
            bertahap dari saldo Anda.
          </p>
          <button
            type="button"
            onClick={onAddGoal}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Buat Target Wishlist
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((goal) => {
            const prog = getGoalProgress(goal);
            const isDeleting = confirmDeleteId === goal.id;

            return (
              <article
                key={goal.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative aspect-4/3 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {goal.imageUrl ? (
                    <img
                      src={goal.imageUrl}
                      alt={goal.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-linear-to-br from-slate-100 to-slate-200 text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
                      <ImageIcon className="h-8 w-8" />
                      <span className="px-4 text-center text-xs font-medium">{goal.name}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${
                          prog.statusLabel === 'TARGET TERCAPAI'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : prog.statusLabel === 'Sudah Dibeli'
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {prog.statusLabel} · {formatPercent(prog.progress)}
                      </p>
                      <h3 className="mt-1 truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                        {goal.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onViewDetail(goal)}
                        aria-label={`Detail ${goal.name}`}
                        title="Lihat detail"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {goal.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onEditGoal(goal)}
                          aria-label={`Edit ${goal.name}`}
                          title="Edit target"
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isDeleting ? null : goal.id)}
                        aria-label={`Hapus ${goal.name}`}
                        title="Hapus target"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        goal.status === 'purchased'
                          ? 'bg-slate-400 dark:bg-slate-600'
                          : 'bg-emerald-600 dark:bg-emerald-500'
                      }`}
                      style={{ width: `${prog.progress}%` }}
                    />
                  </div>

                  {/* Numerical Breakdown */}
                  <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Target</dt>
                      <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatIDR(goal.targetPrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Terkumpul</dt>
                      <dd className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatIDR(goal.savedAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Sisa</dt>
                      <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatIDR(prog.remaining)}
                      </dd>
                    </div>
                  </dl>

                  {isDeleting ? (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs dark:border-red-900/60 dark:bg-red-950/40">
                      <p className="font-medium text-red-800 dark:text-red-200">
                        Hapus "{goal.name}"?{' '}
                        {goal.status === 'active' && goal.savedAmount > 0
                          ? `Tabungan ${formatIDR(goal.savedAmount)} akan dikembalikan ke saldo tersedia.`
                          : ''}
                      </p>
                      <div className="mt-2.5 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteGoal(goal);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Ya, Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto pt-4">
                      {goal.status === 'active' && !prog.isAchieved && (
                        <button
                          type="button"
                          onClick={() => onDepositGoal(goal.id)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                        >
                          <PiggyBank className="h-4 w-4" />
                          Setor Tabungan
                        </button>
                      )}

                      {prog.isAchieved && (
                        <button
                          type="button"
                          onClick={() => onPurchaseGoal(goal)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Tandai Sudah Dibeli
                        </button>
                      )}

                      {goal.status === 'purchased' && (
                        <button
                          type="button"
                          onClick={() => onViewDetail(goal)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Lihat Riwayat Pembelian
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
