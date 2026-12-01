import React from 'react';
import {
  LayoutDashboard,
  Heart,
  PiggyBank,
  ArrowLeftRight,
  Settings,
  Plus,
  Sun,
  Moon,
  Lock,
} from 'lucide-react';
import { formatIDR, PRESET_WISHLIST_IMAGES } from '../lib/finance';

export type NavTab = 'dashboard' | 'wishlist' | 'tabungan' | 'transaksi' | 'pengaturan';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  availableBalance: number;
  userName: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenQuickTransaction: () => void;
  pinEnabled: boolean;
  onLockVault: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'tabungan', label: 'Tabungan', icon: PiggyBank },
  { id: 'transaksi', label: 'Transaksi', icon: ArrowLeftRight },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Ringkasan Keuangan',
  wishlist: 'Target Pembelian Wishlist',
  tabungan: 'Setoran & Alokasi Tabungan',
  transaksi: 'Riwayat Transaksi',
  pengaturan: 'Pengaturan & Keamanan',
};

export function AppShell({
  activeTab,
  onSelectTab,
  availableBalance,
  userName,
  isDark,
  onToggleTheme,
  onOpenQuickTransaction,
  pinEnabled,
  onLockVault,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900">
        <div className="flex h-16 items-center border-b border-slate-200 px-6 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            SavingMoney
          </span>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 space-y-1 px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Saldo Tersedia</p>
            <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {formatIDR(availableBalance)}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3 px-1">
            <img
              src={PRESET_WISHLIST_IMAGES.avatar}
              alt={userName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {userName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Brankas Pribadi</p>
            </div>
            {pinEnabled && (
              <button
                type="button"
                onClick={onLockVault}
                aria-label="Kunci brankas sekarang"
                title="Kunci brankas"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Clean single-row Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white lg:hidden whitespace-nowrap shrink-0">
              SavingMoney
            </span>
            <h1 className="hidden truncate font-display text-base font-semibold text-slate-900 dark:text-white sm:text-lg lg:block">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenQuickTransaction}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:px-4 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">Catat</span>
              <span className="hidden sm:inline">Catat Transaksi</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <h2 className="mb-5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white lg:hidden">
            {TAB_TITLES[activeTab]}
          </h2>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 15% mobile height) */}
      <nav
        aria-label="Navigasi Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-2 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-w-[56px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
