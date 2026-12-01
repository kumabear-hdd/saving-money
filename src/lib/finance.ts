export type TransactionCategory =
  | 'income'
  | 'deposit'
  | 'withdrawal'
  | 'purchase'
  | 'adjustment';

export type IncomeCategory =
  | 'Gaji'
  | 'Bonus'
  | 'Hadiah'
  | 'Uang saku'
  | 'Pendapatan lainnya';

export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
  'Gaji',
  'Bonus',
  'Hadiah',
  'Uang saku',
  'Pendapatan lainnya',
] as const;

export const TRANSACTION_CATEGORY_LABELS: Record<TransactionCategory, string> = {
  income: 'Uang masuk',
  deposit: 'Setoran tabungan',
  withdrawal: 'Penarikan tabungan',
  purchase: 'Pembelian barang',
  adjustment: 'Penyesuaian saldo',
};

export interface WishlistItem {
  id: string;
  name: string;
  targetPrice: number;
  savedAmount: number;
  imageUrl?: string;
  status: 'active' | 'purchased';
  createdAt: string;
  purchasedAt?: string;
}

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  direction?: 'add' | 'subtract';
  category: TransactionCategory;
  incomeCategory?: IncomeCategory;
  description: string;
  goalId?: string;
  goalName?: string;
  idempotencyKey?: string;
}

export interface FinancialState {
  isInitialized: boolean;
  userName: string;
  initialBalance: number;
  wishlist: WishlistItem[];
  transactions: Transaction[];
  processedIdempotencyKeys: string[];
  updatedAt: string;
}

export interface FinancialMetrics {
  availableBalance: number;
  totalSavings: number;
  totalActiveTarget: number;
  totalRemainingTarget: number;
  overallProgress: number;
  activeGoalsCount: number;
  achievedGoalsCount: number;
  purchasedGoalsCount: number;
  totalIncome: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalPurchased: number;
  totalExpenses: number;
  totalPositiveAdjustments: number;
}

export interface GoalProgressInfo {
  remaining: number;
  progress: number;
  isAchieved: boolean;
  statusLabel: 'Menabung' | 'TARGET TERCAPAI' | 'Sudah Dibeli';
}

export class FinanceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FinanceValidationError';
  }
}

export const PRESET_WISHLIST_IMAGES = {
  shoes: '/src/assets/images/wishlist_shoes_1796046370655.jpg',
  headphones: '/src/assets/images/wishlist_headphones_1796046370900.jpg',
  laptop: '/src/assets/images/wishlist_laptop_1796046371925.jpg',
  avatar: '/src/assets/images/avatar_user_1796046372016.jpg',
} as const;

export function createEmptyState(): FinancialState {
  return {
    isInitialized: false,
    userName: 'Pengguna SavingMoney',
    initialBalance: 0,
    wishlist: [],
    transactions: [],
    processedIdempotencyKeys: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createDemoSeedState(now = new Date().toISOString()): FinancialState {
  return {
    isInitialized: true,
    userName: 'Daffa Pratama',
    initialBalance: 500000,
    wishlist: [
      {
        id: 'goal-sepatu',
        name: 'Sepatu Lari Minimalis',
        targetPrice: 300000,
        savedAmount: 150000,
        imageUrl: PRESET_WISHLIST_IMAGES.shoes,
        status: 'active',
        createdAt: now,
      },
      {
        id: 'goal-headphone',
        name: 'Headphone Wireless ANC',
        targetPrice: 250000,
        savedAmount: 50000,
        imageUrl: PRESET_WISHLIST_IMAGES.headphones,
        status: 'active',
        createdAt: now,
      },
      {
        id: 'goal-laptop',
        name: 'Laptop Ultrabook Kerja',
        targetPrice: 5000000,
        savedAmount: 0,
        imageUrl: PRESET_WISHLIST_IMAGES.laptop,
        status: 'active',
        createdAt: now,
      },
    ],
    transactions: [
      {
        id: 'tx-demo-3',
        date: now,
        amount: 50000,
        category: 'deposit',
        description: 'Alokasi tabungan awal untuk Headphone Wireless ANC',
        goalId: 'goal-headphone',
        goalName: 'Headphone Wireless ANC',
      },
      {
        id: 'tx-demo-2',
        date: now,
        amount: 100000,
        category: 'deposit',
        description: 'Setoran kedua untuk Sepatu Lari Minimalis',
        goalId: 'goal-sepatu',
        goalName: 'Sepatu Lari Minimalis',
      },
      {
        id: 'tx-demo-1',
        date: now,
        amount: 50000,
        category: 'deposit',
        description: 'Setoran pertama untuk Sepatu Lari Minimalis',
        goalId: 'goal-sepatu',
        goalName: 'Sepatu Lari Minimalis',
      },
    ],
    processedIdempotencyKeys: [],
    updatedAt: now,
  };
}

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(safe));
  return safe < 0 ? `-Rp${absFormatted}` : `Rp${absFormatted}`;
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const rounded = Math.round(safe * 100) / 100;
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded)}%`;
}

export function parseNumericInput(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.floor(raw) : NaN;
  }
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (!digitsOnly) return NaN;
  const parsed = Number.parseInt(digitsOnly, 10);
  return Number.isSafeInteger(parsed) ? parsed : NaN;
}

export function getGoalProgress(goal: WishlistItem): GoalProgressInfo {
  const remaining = Math.max(0, goal.targetPrice - goal.savedAmount);
  const progress =
    goal.targetPrice > 0
      ? Math.min(100, (goal.savedAmount / goal.targetPrice) * 100)
      : 0;
  const isAchieved = goal.status === 'active' && goal.savedAmount >= goal.targetPrice;

  let statusLabel: GoalProgressInfo['statusLabel'] = 'Menabung';
  if (goal.status === 'purchased') {
    statusLabel = 'Sudah Dibeli';
  } else if (isAchieved) {
    statusLabel = 'TARGET TERCAPAI';
  }

  return {
    remaining,
    progress,
    isAchieved,
    statusLabel,
  };
}

export function computeMetrics(state: FinancialState): FinancialMetrics {
  let totalIncome = 0;
  let totalDeposits = 0;
  let totalWithdrawals = 0;
  let totalPurchased = 0;
  let totalPositiveAdjustments = 0;
  let totalNegativeAdjustments = 0;

  for (const tx of state.transactions) {
    switch (tx.category) {
      case 'income':
        totalIncome += tx.amount;
        break;
      case 'deposit':
        totalDeposits += tx.amount;
        break;
      case 'withdrawal':
        totalWithdrawals += tx.amount;
        break;
      case 'purchase':
        totalPurchased += tx.amount;
        break;
      case 'adjustment':
        if (tx.direction === 'subtract') {
          totalNegativeAdjustments += tx.amount;
        } else {
          totalPositiveAdjustments += tx.amount;
        }
        break;
    }
  }

  const availableBalance =
    state.initialBalance +
    totalIncome +
    totalPositiveAdjustments +
    totalWithdrawals -
    totalDeposits -
    totalNegativeAdjustments;

  const activeGoals = state.wishlist.filter((g) => g.status !== 'purchased');
  const purchasedGoals = state.wishlist.filter((g) => g.status === 'purchased');

  const totalSavings = activeGoals.reduce((sum, g) => sum + g.savedAmount, 0);
  const totalActiveTarget = activeGoals.reduce((sum, g) => sum + g.targetPrice, 0);
  const totalRemainingTarget = activeGoals.reduce(
    (sum, g) => sum + Math.max(0, g.targetPrice - g.savedAmount),
    0
  );
  const overallProgress =
    totalActiveTarget > 0
      ? Math.min(100, (totalSavings / totalActiveTarget) * 100)
      : 0;
  const achievedGoalsCount = activeGoals.filter(
    (g) => g.savedAmount >= g.targetPrice
  ).length;

  return {
    availableBalance,
    totalSavings,
    totalActiveTarget,
    totalRemainingTarget,
    overallProgress,
    activeGoalsCount: activeGoals.length,
    achievedGoalsCount,
    purchasedGoalsCount: purchasedGoals.length,
    totalIncome,
    totalDeposits,
    totalWithdrawals,
    totalPurchased,
    totalExpenses: totalNegativeAdjustments + totalPurchased,
    totalPositiveAdjustments,
  };
}

function recordIdempotency(
  state: FinancialState,
  idempotencyKey?: string
): { duplicate: boolean; keys: string[] } {
  if (!idempotencyKey) {
    return { duplicate: false, keys: state.processedIdempotencyKeys };
  }
  if (state.processedIdempotencyKeys.includes(idempotencyKey)) {
    return { duplicate: true, keys: state.processedIdempotencyKeys };
  }
  const nextKeys = [idempotencyKey, ...state.processedIdempotencyKeys].slice(0, 200);
  return { duplicate: false, keys: nextKeys };
}

function makeId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function assertPositiveAmount(amount: number, label = 'Nominal'): number {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new FinanceValidationError(`${label} harus berupa angka lebih dari Rp0.`);
  }
  return amount;
}

export function initializeAccount(
  state: FinancialState,
  params: {
    initialBalance: number;
    userName?: string;
    seedDemo?: boolean;
  }
): FinancialState {
  if (params.seedDemo) {
    return createDemoSeedState();
  }
  if (!Number.isSafeInteger(params.initialBalance) || params.initialBalance < 0) {
    throw new FinanceValidationError('Saldo awal tidak boleh negatif.');
  }
  const cleanName = (params.userName ?? '').trim().slice(0, 60) || 'Pengguna SavingMoney';
  const now = new Date().toISOString();
  return {
    ...state,
    isInitialized: true,
    userName: cleanName,
    initialBalance: params.initialBalance,
    updatedAt: now,
  };
}

export function createWishlistGoal(
  state: FinancialState,
  params: {
    name: string;
    targetPrice: number;
    imageUrl?: string;
  }
): { state: FinancialState; goal: WishlistItem } {
  const cleanName = params.name.trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new FinanceValidationError('Nama barang harus antara 2 hingga 80 karakter.');
  }
  const targetPrice = assertPositiveAmount(params.targetPrice, 'Harga target');
  const now = new Date().toISOString();
  const goal: WishlistItem = {
    id: makeId('goal'),
    name: cleanName,
    targetPrice,
    savedAmount: 0,
    imageUrl: params.imageUrl?.trim() || undefined,
    status: 'active',
    createdAt: now,
  };

  return {
    goal,
    state: {
      ...state,
      wishlist: [goal, ...state.wishlist],
      updatedAt: now,
    },
  };
}

export function updateWishlistGoal(
  state: FinancialState,
  params: {
    goalId: string;
    name: string;
    targetPrice: number;
    imageUrl?: string | null;
  }
): { state: FinancialState; goal: WishlistItem } {
  const existing = state.wishlist.find((g) => g.id === params.goalId);
  if (!existing) {
    throw new FinanceValidationError('Target barang tidak ditemukan.');
  }
  if (existing.status === 'purchased') {
    throw new FinanceValidationError('Barang yang sudah dibeli tidak dapat diubah.');
  }
  const cleanName = params.name.trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new FinanceValidationError('Nama barang harus antara 2 hingga 80 karakter.');
  }
  const targetPrice = assertPositiveAmount(params.targetPrice, 'Harga target');
  if (targetPrice < existing.savedAmount) {
    throw new FinanceValidationError(
      `Harga target tidak boleh lebih kecil dari tabungan yang sudah terkumpul (${formatIDR(existing.savedAmount)}). Tarik tabungan terlebih dahulu jika ingin menurunkan target.`
    );
  }

  const now = new Date().toISOString();
  const updatedGoal: WishlistItem = {
    ...existing,
    name: cleanName,
    targetPrice,
    imageUrl:
      params.imageUrl === null
        ? undefined
        : params.imageUrl !== undefined
          ? params.imageUrl.trim() || undefined
          : existing.imageUrl,
  };

  return {
    goal: updatedGoal,
    state: {
      ...state,
      wishlist: state.wishlist.map((g) => (g.id === params.goalId ? updatedGoal : g)),
      updatedAt: now,
    },
  };
}

export function deleteWishlistGoal(
  state: FinancialState,
  params: {
    goalId: string;
    idempotencyKey?: string;
  }
): { state: FinancialState; refundedAmount: number } {
  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, refundedAmount: 0 };
  }

  const existing = state.wishlist.find((g) => g.id === params.goalId);
  if (!existing) {
    throw new FinanceValidationError('Target barang tidak ditemukan.');
  }

  const now = new Date().toISOString();
  let transactions = state.transactions;
  let refundedAmount = 0;

  if (existing.status === 'active' && existing.savedAmount > 0) {
    refundedAmount = existing.savedAmount;
    const refundTx: Transaction = {
      id: makeId('tx'),
      date: now,
      amount: refundedAmount,
      category: 'withdrawal',
      description: `Pengembalian tabungan otomatis dari penghapusan target "${existing.name}"`,
      goalId: existing.id,
      goalName: existing.name,
      idempotencyKey: params.idempotencyKey,
    };
    transactions = [refundTx, ...transactions];
  }

  return {
    refundedAmount,
    state: {
      ...state,
      wishlist: state.wishlist.filter((g) => g.id !== params.goalId),
      transactions,
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}

export function addIncome(
  state: FinancialState,
  params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description?: string;
    idempotencyKey?: string;
  }
): { state: FinancialState; transaction: Transaction | null } {
  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, transaction: null };
  }

  const amount = assertPositiveAmount(params.amount, 'Nominal pemasukan');
  if (!INCOME_CATEGORIES.includes(params.incomeCategory)) {
    throw new FinanceValidationError('Kategori pemasukan tidak valid.');
  }

  const now = new Date().toISOString();
  const description =
    params.description?.trim().slice(0, 160) ||
    `Pemasukan kategori ${params.incomeCategory}`;

  const tx: Transaction = {
    id: makeId('tx'),
    date: now,
    amount,
    category: 'income',
    incomeCategory: params.incomeCategory,
    description,
    idempotencyKey: params.idempotencyKey,
  };

  return {
    transaction: tx,
    state: {
      ...state,
      transactions: [tx, ...state.transactions],
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}

export function depositToGoal(
  state: FinancialState,
  params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey?: string;
  }
): {
  state: FinancialState;
  transaction: Transaction | null;
  goal: WishlistItem;
  justAchieved: boolean;
} {
  const goal = state.wishlist.find((g) => g.id === params.goalId);
  if (!goal) {
    throw new FinanceValidationError('Target wishlist tidak ditemukan.');
  }

  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, transaction: null, goal, justAchieved: false };
  }

  if (goal.status === 'purchased') {
    throw new FinanceValidationError('Target ini sudah ditandai sebagai sudah dibeli.');
  }

  const amount = assertPositiveAmount(params.amount, 'Nominal setoran');
  const metrics = computeMetrics(state);
  if (amount > metrics.availableBalance) {
    throw new FinanceValidationError(
      `Saldo tersedia (${formatIDR(metrics.availableBalance)}) tidak mencukupi untuk setoran ${formatIDR(amount)}.`
    );
  }

  const remaining = Math.max(0, goal.targetPrice - goal.savedAmount);
  if (remaining <= 0) {
    throw new FinanceValidationError('Target tabungan barang ini sudah terpenuhi.');
  }
  if (amount > remaining) {
    throw new FinanceValidationError(
      `Nominal setoran melebihi sisa target (${formatIDR(remaining)}).`
    );
  }

  const now = new Date().toISOString();
  const nextSavedAmount = goal.savedAmount + amount;
  const justAchieved =
    goal.savedAmount < goal.targetPrice && nextSavedAmount >= goal.targetPrice;

  const updatedGoal: WishlistItem = {
    ...goal,
    savedAmount: nextSavedAmount,
  };

  const tx: Transaction = {
    id: makeId('tx'),
    date: now,
    amount,
    category: 'deposit',
    description:
      params.description?.trim().slice(0, 160) ||
      `Setoran tabungan untuk ${goal.name}`,
    goalId: goal.id,
    goalName: goal.name,
    idempotencyKey: params.idempotencyKey,
  };

  return {
    transaction: tx,
    goal: updatedGoal,
    justAchieved,
    state: {
      ...state,
      wishlist: state.wishlist.map((g) => (g.id === goal.id ? updatedGoal : g)),
      transactions: [tx, ...state.transactions],
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}

export function withdrawFromGoal(
  state: FinancialState,
  params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey?: string;
  }
): {
  state: FinancialState;
  transaction: Transaction | null;
  goal: WishlistItem;
} {
  const goal = state.wishlist.find((g) => g.id === params.goalId);
  if (!goal) {
    throw new FinanceValidationError('Target wishlist tidak ditemukan.');
  }

  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, transaction: null, goal };
  }

  if (goal.status === 'purchased') {
    throw new FinanceValidationError('Tabungan dari barang yang sudah dibeli tidak dapat ditarik.');
  }

  const amount = assertPositiveAmount(params.amount, 'Nominal penarikan');
  if (amount > goal.savedAmount) {
    throw new FinanceValidationError(
      `Nominal penarikan melebihi tabungan terkumpul pada target ini (${formatIDR(goal.savedAmount)}).`
    );
  }

  const now = new Date().toISOString();
  const updatedGoal: WishlistItem = {
    ...goal,
    savedAmount: goal.savedAmount - amount,
  };

  const tx: Transaction = {
    id: makeId('tx'),
    date: now,
    amount,
    category: 'withdrawal',
    description:
      params.description?.trim().slice(0, 160) ||
      `Penarikan tabungan dari ${goal.name} ke saldo tersedia`,
    goalId: goal.id,
    goalName: goal.name,
    idempotencyKey: params.idempotencyKey,
  };

  return {
    transaction: tx,
    goal: updatedGoal,
    state: {
      ...state,
      wishlist: state.wishlist.map((g) => (g.id === goal.id ? updatedGoal : g)),
      transactions: [tx, ...state.transactions],
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}

export function purchaseGoal(
  state: FinancialState,
  params: {
    goalId: string;
    description?: string;
    idempotencyKey?: string;
  }
): {
  state: FinancialState;
  transaction: Transaction | null;
  goal: WishlistItem;
} {
  const goal = state.wishlist.find((g) => g.id === params.goalId);
  if (!goal) {
    throw new FinanceValidationError('Target wishlist tidak ditemukan.');
  }

  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, transaction: null, goal };
  }

  if (goal.status === 'purchased') {
    throw new FinanceValidationError('Barang ini sudah ditandai sebagai sudah dibeli.');
  }

  if (goal.savedAmount < goal.targetPrice) {
    throw new FinanceValidationError(
      `Target tabungan belum terpenuhi. Kurang ${formatIDR(goal.targetPrice - goal.savedAmount)} lagi.`
    );
  }

  const now = new Date().toISOString();
  const updatedGoal: WishlistItem = {
    ...goal,
    status: 'purchased',
    purchasedAt: now,
  };

  const tx: Transaction = {
    id: makeId('tx'),
    date: now,
    amount: goal.savedAmount,
    category: 'purchase',
    description:
      params.description?.trim().slice(0, 160) ||
      `Pembelian barang tercapai: ${goal.name}`,
    goalId: goal.id,
    goalName: goal.name,
    idempotencyKey: params.idempotencyKey,
  };

  return {
    transaction: tx,
    goal: updatedGoal,
    state: {
      ...state,
      wishlist: state.wishlist.map((g) => (g.id === goal.id ? updatedGoal : g)),
      transactions: [tx, ...state.transactions],
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}

export function adjustBalance(
  state: FinancialState,
  params: {
    direction: 'add' | 'subtract';
    amount: number;
    description?: string;
    idempotencyKey?: string;
  }
): { state: FinancialState; transaction: Transaction | null } {
  const idem = recordIdempotency(state, params.idempotencyKey);
  if (idem.duplicate) {
    return { state, transaction: null };
  }

  const amount = assertPositiveAmount(params.amount, 'Nominal penyesuaian');
  const metrics = computeMetrics(state);

  if (params.direction === 'subtract' && amount > metrics.availableBalance) {
    throw new FinanceValidationError(
      `Pengurangan saldo (${formatIDR(amount)}) tidak boleh membuat saldo tersedia menjadi negatif (Saat ini: ${formatIDR(metrics.availableBalance)}).`
    );
  }

  const now = new Date().toISOString();
  const tx: Transaction = {
    id: makeId('tx'),
    date: now,
    amount,
    direction: params.direction,
    category: 'adjustment',
    description:
      params.description?.trim().slice(0, 160) ||
      (params.direction === 'add'
        ? 'Penyesuaian penambahan saldo tersedia'
        : 'Pengeluaran / penyesuaian pengurangan saldo tersedia'),
    idempotencyKey: params.idempotencyKey,
  };

  return {
    transaction: tx,
    state: {
      ...state,
      transactions: [tx, ...state.transactions],
      processedIdempotencyKeys: idem.keys,
      updatedAt: now,
    },
  };
}
