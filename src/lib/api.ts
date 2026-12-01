import {
  FinancialMetrics,
  FinancialState,
  IncomeCategory,
  WishlistItem,
} from './finance';

export interface VaultSecurityMeta {
  algorithm: 'AES-256-GCM';
  keyDerivation: 'scrypt';
  encryptedAtRest: boolean;
  pinEnabled: boolean;
  lastSavedAt: string;
  transactionCount: number;
  wishlistCount: number;
}

export interface StateResponse {
  state: FinancialState;
  metrics: FinancialMetrics;
  meta: VaultSecurityMeta;
  token?: string;
}

export interface StatusResponse {
  initialized: boolean;
  pinEnabled: boolean;
  algorithm: string;
}

class ApiClient {
  private sessionToken: string | null = null;

  setToken(token: string | null): void {
    this.sessionToken = token;
  }

  hasToken(): boolean {
    return Boolean(this.sessionToken);
  }

  private async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.sessionToken) {
      headers.set('Authorization', `Bearer ${this.sessionToken}`);
    }

    const res = await fetch(url, {
      ...options,
      headers,
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(payload.error || 'Terjadi kesalahan saat menghubungi server.');
      (error as Error & { code?: string; status?: number }).code = payload.code;
      (error as Error & { code?: string; status?: number }).status = res.status;
      throw error;
    }

    return payload as T;
  }

  getStatus(): Promise<StatusResponse> {
    return this.request<StatusResponse>('/api/status');
  }

  async unlock(pin: string): Promise<void> {
    const res = await this.request<{ token: string }>('/api/auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    this.sessionToken = res.token;
  }

  getState(): Promise<StateResponse> {
    return this.request<StateResponse>('/api/state');
  }

  async initialize(params: {
    initialBalance?: number;
    userName?: string;
    pin?: string;
    seedDemo?: boolean;
  }): Promise<StateResponse> {
    const res = await this.request<StateResponse>('/api/initialize', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (res.token) {
      this.sessionToken = res.token;
    }
    return res;
  }

  createWishlistGoal(params: {
    name: string;
    targetPrice: number;
    imageUrl?: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.request('/api/wishlist', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  updateWishlistGoal(
    goalId: string,
    params: {
      name: string;
      targetPrice: number;
      imageUrl?: string | null;
    }
  ): Promise<StateResponse & { goal: WishlistItem }> {
    return this.request(`/api/wishlist/${encodeURIComponent(goalId)}`, {
      method: 'PATCH',
      body: JSON.stringify(params),
    });
  }

  deleteWishlistGoal(
    goalId: string,
    idempotencyKey: string
  ): Promise<StateResponse & { refundedAmount: number }> {
    return this.request(`/api/wishlist/${encodeURIComponent(goalId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ idempotencyKey }),
    });
  }

  addIncome(params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.request('/api/transactions/income', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  depositToGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem; justAchieved: boolean }> {
    return this.request('/api/transactions/deposit', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  withdrawFromGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.request('/api/transactions/withdraw', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  purchaseGoal(params: {
    goalId: string;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.request('/api/transactions/purchase', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  adjustBalance(params: {
    direction: 'add' | 'subtract';
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.request('/api/transactions/adjust', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async setSecurityPin(params: {
    action: 'set' | 'disable';
    pin?: string;
    currentPin?: string;
  }): Promise<{ meta: VaultSecurityMeta }> {
    const res = await this.request<{ meta: VaultSecurityMeta; token?: string }>('/api/security/pin', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (res.token) {
      this.sessionToken = res.token;
    } else if (params.action === 'disable') {
      this.sessionToken = null;
    }
    return { meta: res.meta };
  }

  uploadImage(dataUrl: string): Promise<{ imageUrl: string }> {
    return this.request('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  }

  exportBackup(): Promise<unknown> {
    return this.request('/api/export');
  }

  async resetVault(): Promise<StateResponse> {
    const res = await this.request<StateResponse>('/api/reset', {
      method: 'POST',
    });
    this.sessionToken = null;
    return res;
  }
}

export const api = new ApiClient();

export function createIdempotencyKey(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
