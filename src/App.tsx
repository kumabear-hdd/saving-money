import { useCallback, useEffect, useState } from 'react';
import {
  FinancialMetrics,
  FinancialState,
  formatIDR,
  IncomeCategory,
  WishlistItem,
} from './lib/finance';
import { api, createIdempotencyKey, StateResponse, VaultSecurityMeta } from './lib/api';
import { AppShell, NavTab } from './components/AppShell';
import { OnboardingSetup } from './components/OnboardingSetup';
import { PinLockScreen } from './components/PinLockScreen';
import { DashboardView } from './components/DashboardView';
import { WishlistView } from './components/WishlistView';
import { TabunganView } from './components/TabunganView';
import { TransaksiView } from './components/TransaksiView';
import { PengaturanView } from './components/PengaturanView';
import { TransactionModal, TransactionModalMode } from './components/TransactionModal';
import { GoalDetailModal, WishlistFormModal } from './components/WishlistModals';
import { ToastBanner, ToastNotice } from './components/ToastBanner';
import { OfflineIndicator } from './components/PWAInstallBanner';

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [state, setState] = useState<FinancialState | null>(null);
  const [metrics, setMetrics] = useState<FinancialMetrics | null>(null);
  const [meta, setMeta] = useState<VaultSecurityMeta | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('savingmoney-theme') === 'dark';
  });

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<TransactionModalMode>('deposit');
  const [txModalGoalId, setTxModalGoalId] = useState<string | undefined>(undefined);

  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<WishlistItem | null>(null);
  const [detailGoalId, setDetailGoalId] = useState<string | null>(null);

  const [notices, setNotices] = useState<ToastNotice[]>([]);

  const pushNotice = useCallback(
    (notice: Omit<ToastNotice, 'id'>) => {
      const id = createIdempotencyKey();
      setNotices((prev) => [{ ...notice, id }, ...prev].slice(0, 4));
      setTimeout(() => {
        setNotices((prev) => prev.filter((n) => n.id !== id));
      }, 5500);
    },
    []
  );

  const applyServerSnapshot = useCallback((res: StateResponse) => {
    setState(res.state);
    setMetrics(res.metrics);
    setMeta(res.meta);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      window.localStorage.setItem('savingmoney-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('savingmoney-theme', 'light');
    }
  }, [isDark]);

  const loadInitialVault = useCallback(async () => {
    setIsLoading(true);
    try {
      const status = await api.getStatus();
      if (status.pinEnabled && !api.hasToken()) {
        setIsLocked(true);
        setIsLoading(false);
        return;
      }

      const data = await api.getState();
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && !data.state.isInitialized) {
        const seeded = await api.initialize({ seedDemo: true });
        applyServerSnapshot(seeded);
      } else {
        applyServerSnapshot(data);
      }
      setIsLocked(false);
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      if (code === 'VAULT_LOCKED') {
        setIsLocked(true);
      } else {
        pushNotice({
          type: 'error',
          title: 'Gagal Memuat Data',
          message: err instanceof Error ? err.message : 'Koneksi ke brankas terenkripsi gagal.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [applyServerSnapshot, pushNotice]);

  useEffect(() => {
    void loadInitialVault();
  }, [loadInitialVault]);

  const handleUnlock = async (pin: string) => {
    setIsSubmitting(true);
    setLockError(null);
    try {
      await api.unlock(pin);
      const data = await api.getState();
      applyServerSnapshot(data);
      setIsLocked(false);
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'PIN tidak valid.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitialize = async (params: {
    initialBalance?: number;
    userName?: string;
    pin?: string;
    seedDemo?: boolean;
  }) => {
    setIsSubmitting(true);
    setLockError(null);
    try {
      const res = await api.initialize(params);
      applyServerSnapshot(res);
      pushNotice({
        type: 'success',
        title: 'Brankas SavingMoney Siap',
        message: params.seedDemo
          ? 'Data simulasi berhasil dimuat dan dienkripsi.'
          : `Saldo awal ${formatIDR(res.state.initialBalance)} berhasil disimpan.`,
      });
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi awal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVaultLockError = useCallback((err: unknown): boolean => {
    const code = (err as Error & { code?: string })?.code;
    if (code === 'VAULT_LOCKED') {
      api.setToken(null);
      setTxModalOpen(false);
      setWishlistModalOpen(false);
      setDetailGoalId(null);
      setLockError(err instanceof Error ? err.message : 'Sesi terkunci. Silakan masukkan PIN keamanan.');
      setIsLocked(true);
      return true;
    }
    return false;
  }, []);

  const handleSaveGoal = async (params: {
    goalId?: string;
    name: string;
    targetPrice: number;
    imageUrl?: string | null;
  }) => {
    setIsSubmitting(true);
    try {
      if (params.goalId) {
        const res = await api.updateWishlistGoal(params.goalId, {
          name: params.name,
          targetPrice: params.targetPrice,
          imageUrl: params.imageUrl,
        });
        applyServerSnapshot(res);
        pushNotice({
          type: 'success',
          title: 'Target Diperbarui',
          message: `${res.goal.name} diperbarui ke ${formatIDR(res.goal.targetPrice)}.`,
        });
      } else {
        const res = await api.createWishlistGoal({
          name: params.name,
          targetPrice: params.targetPrice,
          imageUrl: params.imageUrl || undefined,
        });
        applyServerSnapshot(res);
        pushNotice({
          type: 'success',
          title: 'Target Wishlist Ditambahkan',
          message: `${res.goal.name} (${formatIDR(res.goal.targetPrice)}) siap ditabung.`,
        });
      }
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGoal = async (goal: WishlistItem) => {
    setIsSubmitting(true);
    try {
      const res = await api.deleteWishlistGoal(goal.id, createIdempotencyKey());
      applyServerSnapshot(res);
      pushNotice({
        type: 'success',
        title: 'Target Dihapus',
        message:
          res.refundedAmount > 0
            ? `${goal.name} dihapus dan tabungan ${formatIDR(res.refundedAmount)} dikembalikan ke saldo tersedia.`
            : `${goal.name} dihapus dari wishlist.`,
      });
    } catch (err) {
      if (!handleVaultLockError(err)) {
        pushNotice({
          type: 'error',
          title: 'Gagal Menghapus Target',
          message: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddIncome = async (params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description: string;
  }) => {
    setIsSubmitting(true);
    try {
      const res = await api.addIncome({
        ...params,
        idempotencyKey: createIdempotencyKey(),
      });
      applyServerSnapshot(res);
      pushNotice({
        type: 'success',
        title: 'Pemasukan Dicatat',
        message: `+${formatIDR(params.amount)} (${params.incomeCategory}) ditambahkan ke saldo tersedia.`,
      });
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeposit = async (params: {
    goalId: string;
    amount: number;
    description: string;
  }) => {
    setIsSubmitting(true);
    try {
      const res = await api.depositToGoal({
        ...params,
        idempotencyKey: createIdempotencyKey(),
      });
      applyServerSnapshot(res);
      if (res.justAchieved) {
        pushNotice({
          type: 'celebration',
          title: 'TARGET TERCAPAI!',
          message: `Tabungan untuk ${res.goal.name} sudah genap ${formatIDR(res.goal.targetPrice)}. Anda dapat menandainya sebagai sudah dibeli.`,
        });
      } else {
        pushNotice({
          type: 'success',
          title: 'Setoran Tabungan Berhasil',
          message: `${formatIDR(params.amount)} dialokasikan ke ${res.goal.name}.`,
        });
      }
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = async (params: {
    goalId: string;
    amount: number;
    description: string;
  }) => {
    setIsSubmitting(true);
    try {
      const res = await api.withdrawFromGoal({
        ...params,
        idempotencyKey: createIdempotencyKey(),
      });
      applyServerSnapshot(res);
      pushNotice({
        type: 'success',
        title: 'Penarikan Berhasil',
        message: `${formatIDR(params.amount)} dikembalikan dari ${res.goal.name} ke saldo tersedia.`,
      });
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePurchaseGoal = async (goalOrId: WishlistItem | string) => {
    const goalId = typeof goalOrId === 'string' ? goalOrId : goalOrId.id;
    setIsSubmitting(true);
    try {
      const res = await api.purchaseGoal({
        goalId,
        idempotencyKey: createIdempotencyKey(),
      });
      applyServerSnapshot(res);
      pushNotice({
        type: 'celebration',
        title: 'Barang Ditandai Sudah Dibeli',
        message: `Selamat! Pembelian ${res.goal.name} sebesar ${formatIDR(res.goal.savedAmount)} telah dicatat.`,
      });
    } catch (err) {
      if (!handleVaultLockError(err)) {
        pushNotice({
          type: 'error',
          title: 'Gagal Memproses Pembelian',
          message: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustBalance = async (params: {
    direction: 'add' | 'subtract';
    amount: number;
    description: string;
  }) => {
    setIsSubmitting(true);
    try {
      const res = await api.adjustBalance({
        ...params,
        idempotencyKey: createIdempotencyKey(),
      });
      applyServerSnapshot(res);
      pushNotice({
        type: 'success',
        title: 'Saldo Disesuaikan',
        message: `Penyesuaian saldo ${params.direction === 'add' ? '+' : '-'}${formatIDR(params.amount)} berhasil disimpan.`,
      });
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPin = async (params: {
    action: 'set' | 'disable';
    pin?: string;
    currentPin?: string;
  }) => {
    try {
      const res = await api.setSecurityPin(params);
      setMeta(res.meta);
      pushNotice({
        type: 'success',
        title: params.action === 'set' ? 'PIN Keamanan Diperbarui' : 'PIN Dinonaktifkan',
        message:
          params.action === 'set'
            ? 'Brankas SavingMoney Anda kini dilindungi PIN.'
            : 'Kunci PIN telah dinonaktifkan.',
      });
    } catch (err) {
      handleVaultLockError(err);
      throw err;
    }
  };

  const handleLockVault = () => {
    api.setToken(null);
    setLockError(null);
    setIsLocked(true);
  };

  const handleExportBackup = async () => {
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `savingmoney-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushNotice({
        type: 'success',
        title: 'Backup Diunduh',
        message: 'Salinan data transaksi berhasil diekspor.',
      });
    } catch (err) {
      if (!handleVaultLockError(err)) {
        pushNotice({
          type: 'error',
          title: 'Ekspor Gagal',
          message: err instanceof Error ? err.message : 'Gagal mengekspor backup.',
        });
      }
    }
  };

  const handleResetVault = async () => {
    setIsSubmitting(true);
    try {
      const res = await api.resetVault();
      applyServerSnapshot(res);
      setLockError(null);
      setActiveTab('dashboard');
      pushNotice({
        type: 'success',
        title: 'Brankas Direset',
        message: 'Silakan atur saldo awal Anda kembali.',
      });
    } catch (err) {
      if (!handleVaultLockError(err)) {
        pushNotice({
          type: 'error',
          title: 'Reset Brankas Gagal',
          message: err instanceof Error ? err.message : 'Gagal mengatur ulang brankas.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openTxModal = (mode: TransactionModalMode, goalId?: string) => {
    setTxModalMode(mode);
    setTxModalGoalId(goalId);
    setTxModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-400">
        <div className="text-center">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            SavingMoney
          </p>
          <p className="mt-1 text-xs">Membuka brankas terenkripsi...</p>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return (
      <>
        <PinLockScreen
          onUnlock={handleUnlock}
          isSubmitting={isSubmitting}
          errorMessage={lockError}
        />
        <ToastBanner
          notices={notices}
          onDismiss={(id) => setNotices((prev) => prev.filter((n) => n.id !== id))}
        />
      </>
    );
  }

  if (!state || !metrics || !state.isInitialized) {
    return (
      <>
        <OnboardingSetup
          onInitialize={handleInitialize}
          isSubmitting={isSubmitting}
          errorMessage={lockError}
        />
        <ToastBanner
          notices={notices}
          onDismiss={(id) => setNotices((prev) => prev.filter((n) => n.id !== id))}
        />
      </>
    );
  }

  const detailGoal = detailGoalId
    ? state.wishlist.find((g) => g.id === detailGoalId) || null
    : null;

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        availableBalance={metrics.availableBalance}
        userName={state.userName}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenQuickTransaction={() => openTxModal('deposit')}
        pinEnabled={Boolean(meta?.pinEnabled)}
        onLockVault={handleLockVault}
      >
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            metrics={metrics}
            onNavigate={setActiveTab}
            onOpenIncome={() => openTxModal('income')}
            onOpenDeposit={(goalId) => openTxModal('deposit', goalId)}
            onOpenNewGoal={() => {
              setEditingGoal(null);
              setWishlistModalOpen(true);
            }}
          />
        )}

        {activeTab === 'wishlist' && (
          <WishlistView
            wishlist={state.wishlist}
            onAddGoal={() => {
              setEditingGoal(null);
              setWishlistModalOpen(true);
            }}
            onEditGoal={(goal) => {
              setEditingGoal(goal);
              setWishlistModalOpen(true);
            }}
            onDeleteGoal={handleDeleteGoal}
            onViewDetail={(goal) => setDetailGoalId(goal.id)}
            onDepositGoal={(goalId) => openTxModal('deposit', goalId)}
            onPurchaseGoal={handlePurchaseGoal}
          />
        )}

        {activeTab === 'tabungan' && (
          <TabunganView
            wishlist={state.wishlist}
            metrics={metrics}
            isSubmitting={isSubmitting}
            onDeposit={handleDeposit}
            onWithdraw={handleWithdraw}
            onPurchaseGoal={handlePurchaseGoal}
            onAddGoal={() => {
              setEditingGoal(null);
              setWishlistModalOpen(true);
            }}
          />
        )}

        {activeTab === 'transaksi' && (
          <TransaksiView
            transactions={state.transactions}
            onOpenIncome={() => openTxModal('income')}
            onOpenAdjustment={() => openTxModal('adjustment')}
          />
        )}

        {activeTab === 'pengaturan' && (
          <PengaturanView
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            meta={meta}
            onSetPin={handleSetPin}
            onLockVault={handleLockVault}
            onExportBackup={handleExportBackup}
            onResetVault={handleResetVault}
          />
        )}
      </AppShell>

      <TransactionModal
        isOpen={txModalOpen}
        initialMode={txModalMode}
        initialGoalId={txModalGoalId}
        wishlist={state.wishlist}
        metrics={metrics}
        isSubmitting={isSubmitting}
        onClose={() => setTxModalOpen(false)}
        onAddIncome={handleAddIncome}
        onDeposit={handleDeposit}
        onWithdraw={handleWithdraw}
        onAdjust={handleAdjustBalance}
      />

      <WishlistFormModal
        isOpen={wishlistModalOpen}
        editingGoal={editingGoal}
        isSubmitting={isSubmitting}
        onClose={() => {
          setWishlistModalOpen(false);
          setEditingGoal(null);
        }}
        onSave={handleSaveGoal}
      />

      <GoalDetailModal
        goal={detailGoal}
        transactions={state.transactions}
        onClose={() => setDetailGoalId(null)}
        onDepositClick={(goalId) => openTxModal('deposit', goalId)}
        onPurchaseClick={(goalId) => void handlePurchaseGoal(goalId)}
      />

      <ToastBanner
        notices={notices}
        onDismiss={(id) => setNotices((prev) => prev.filter((n) => n.id !== id))}
      />
      <OfflineIndicator />
    </>
  );
}
