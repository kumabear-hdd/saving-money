import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  formatIDR,
  Transaction,
  TRANSACTION_CATEGORY_LABELS,
  TransactionCategory,
} from '../lib/finance';

type CategoryFilter = 'all' | TransactionCategory;

interface TransaksiViewProps {
  transactions: Transaction[];
  onOpenIncome: () => void;
  onOpenAdjustment: () => void;
}

const FILTER_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'income', label: 'Uang masuk' },
  { id: 'deposit', label: 'Setoran tabungan' },
  { id: 'withdrawal', label: 'Penarikan tabungan' },
  { id: 'purchase', label: 'Pembelian barang' },
  { id: 'adjustment', label: 'Penyesuaian saldo' },
];

export function TransaksiView({
  transactions,
  onOpenIncome,
  onOpenAdjustment,
}: TransaksiViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = transactions.filter((tx) => {
    if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = `${tx.description} ${tx.goalName ?? ''} ${tx.incomeCategory ?? ''} ${TRANSACTION_CATEGORY_LABELS[tx.category]}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const filteredSum = filtered.reduce((acc, tx) => {
    const isIncoming =
      tx.category === 'income' ||
      tx.category === 'withdrawal' ||
      (tx.category === 'adjustment' && tx.direction === 'add');
    return isIncoming ? acc + tx.amount : acc - tx.amount;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Cari deskripsi atau target transaksi"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari catatan, kategori, atau target..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAdjustment}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Penyesuaian Saldo
          </button>
          <button
            type="button"
            onClick={onOpenIncome}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Uang Masuk
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter kategori transaksi"
        className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
      >
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={categoryFilter === tab.id}
            onClick={() => setCategoryFilter(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              categoryFilter === tab.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 text-xs dark:border-slate-800">
          <span className="font-medium text-slate-500 dark:text-slate-400">
            Menampilkan {filtered.length} transaksi
          </span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            Arus bersih: {filteredSum >= 0 ? '+' : ''}
            {formatIDR(filteredSum)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Belum ada riwayat transaksi yang sesuai
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Semua uang masuk, setoran, penarikan, pembelian, dan penyesuaian saldo tercatat di
              sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Deskripsi & Target</th>
                  <th className="px-5 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tx) => {
                  const isIncoming =
                    tx.category === 'income' ||
                    tx.category === 'withdrawal' ||
                    (tx.category === 'adjustment' && tx.direction === 'add');

                  const dateStr = new Date(tx.date).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {isIncoming ? (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                          )}
                          {TRANSACTION_CATEGORY_LABELS[tx.category]}
                          {tx.incomeCategory ? ` · ${tx.incomeCategory}` : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-sm text-slate-900 dark:text-slate-100">
                          {tx.description}
                        </p>
                        {tx.goalName && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Target: {tx.goalName}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                          isIncoming
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {isIncoming ? '+' : '-'}
                        {formatIDR(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
