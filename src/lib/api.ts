import {
  FinancialMetrics,
  FinancialState,
  IncomeCategory,
  WishlistItem,
} from './finance';
import { LocalEncryptedVault } from './localVault';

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
  private mode: 'unknown' | 'server' | 'local' = 'unknown';
  private detectPromise: Promise<'server' | 'local'> | null = null;
  private initialStatusCache: StatusResponse | null = null;
  private readonly localVault = new LocalEncryptedVault();

  setToken(token: string | null): void {
    this.sessionToken = token;
    if (token === null) {
      this.localVault.lock();
    }
  }

  hasToken(): boolean {
    return Boolean(this.sessionToken);
  }

  private async detectBackend(): Promise<'server' | 'local'> {
    if (this.mode !== 'unknown') {
      return this.mode;
    }
    if (this.detectPromise) {
      return this.detectPromise;
    }
    this.detectPromise = (async () => {
      try {
        const res = await fetch('/api/status', { method: 'GET' });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const statusPayload = (await res.json()) as StatusResponse;
          if (typeof statusPayload?.initialized === 'boolean') {
            this.initialStatusCache = statusPayload;
            this.mode = 'server';
            return 'server';
          }
        }
      } catch {
        // Network/offline/static host without API -> use encrypted local vault
      } finally {
        this.detectPromise = null;
      }
      this.mode = 'local';
      return 'local';
    })();
    return this.detectPromise;
  }

  private async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.sessionToken) {
      headers.set('Authorization', `Bearer ${this.sessionToken}`);
    }

    let res: Response;
    try {
      res = await fetch(url, {
        ...options,
        headers,
      });
    } catch {
      throw new Error('Koneksi ke server terputus. Periksa jaringan Anda lalu coba lagi.');
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const err = new Error('Backend API tidak tersedia.') as Error & { code?: string };
      err.code = 'API_UNAVAILABLE';
      throw err;
    }

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(payload.error || 'Terjadi kesalahan saat memproses permintaan.');
      (error as Error & { code?: string; status?: number }).code = payload.code;
      (error as Error & { code?: string; status?: number }).status = res.status;
      throw error;
    }

    return payload as T;
  }

  private async withMode<T>(
    serverFn: () => Promise<T>,
    localFn: () => Promise<T>
  ): Promise<T> {
    const backend = await this.detectBackend();
    if (backend === 'local') {
      return localFn();
    }
    try {
      return await serverFn();
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      if (code === 'API_UNAVAILABLE') {
        this.mode = 'local';
        return localFn();
      }
      throw err;
    }
  }

  async getStatus(): Promise<StatusResponse> {
    const backend = await this.detectBackend();
    if (backend === 'local') {
      return this.localVault.getStatus();
    }
    if (this.initialStatusCache) {
      const cached = this.initialStatusCache;
      this.initialStatusCache = null;
      return cached;
    }
    return this.request<StatusResponse>('/api/status');
  }

  async unlock(pin: string): Promise<void> {
    await this.withMode(
      async () => {
        const res = await this.request<{ token: string }>('/api/auth/unlock', {
          method: 'POST',
          body: JSON.stringify({ pin }),
        });
        this.sessionToken = res.token;
      },
      async () => {
        await this.localVault.unlock(pin);
        this.sessionToken = 'local-unlocked';
      }
    );
  }

  getState(): Promise<StateResponse> {
    return this.withMode(
      () => this.request<StateResponse>('/api/state'),
      () => this.localVault.getState()
    );
  }

  async initialize(params: {
    initialBalance?: number;
    userName?: string;
    pin?: string;
    seedDemo?: boolean;
  }): Promise<StateResponse> {
    return this.withMode(
      async () => {
        const res = await this.request<StateResponse>('/api/initialize', {
          method: 'POST',
          body: JSON.stringify(params),
        });
        if (res.token) {
          this.sessionToken = res.token;
        }
        return res;
      },
      async () => {
        const res = await this.localVault.initialize(params);
        if (res.token) {
          this.sessionToken = res.token;
        }
        return res;
      }
    );
  }

  createWishlistGoal(params: {
    name: string;
    targetPrice: number;
    imageUrl?: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.withMode(
      () =>
        this.request('/api/wishlist', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.createWishlistGoal(params)
    );
  }

  updateWishlistGoal(
    goalId: string,
    params: {
      name: string;
      targetPrice: number;
      imageUrl?: string | null;
    }
  ): Promise<StateResponse & { goal: WishlistItem }> {
    return this.withMode(
      () =>
        this.request(`/api/wishlist/${encodeURIComponent(goalId)}`, {
          method: 'PATCH',
          body: JSON.stringify(params),
        }),
      () => this.localVault.updateWishlistGoal(goalId, params)
    );
  }

  deleteWishlistGoal(
    goalId: string,
    idempotencyKey: string
  ): Promise<StateResponse & { refundedAmount: number }> {
    return this.withMode(
      () =>
        this.request(`/api/wishlist/${encodeURIComponent(goalId)}`, {
          method: 'DELETE',
          body: JSON.stringify({ idempotencyKey }),
        }),
      () => this.localVault.deleteWishlistGoal(goalId, idempotencyKey)
    );
  }

  addIncome(params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.withMode(
      () =>
        this.request('/api/transactions/income', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.addIncome(params)
    );
  }

  depositToGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem; justAchieved: boolean }> {
    return this.withMode(
      () =>
        this.request('/api/transactions/deposit', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.depositToGoal(params)
    );
  }

  withdrawFromGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.withMode(
      () =>
        this.request('/api/transactions/withdraw', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.withdrawFromGoal(params)
    );
  }

  purchaseGoal(params: {
    goalId: string;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: WishlistItem }> {
    return this.withMode(
      () =>
        this.request('/api/transactions/purchase', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.purchaseGoal(params)
    );
  }

  adjustBalance(params: {
    direction: 'add' | 'subtract';
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.withMode(
      () =>
        this.request('/api/transactions/adjust', {
          method: 'POST',
          body: JSON.stringify(params),
        }),
      () => this.localVault.adjustBalance(params)
    );
  }

  async setSecurityPin(params: {
    action: 'set' | 'disable';
    pin?: string;
    currentPin?: string;
  }): Promise<{ meta: VaultSecurityMeta }> {
    return this.withMode(
      async () => {
        const res = await this.request<{ meta: VaultSecurityMeta; token?: string }>(
          '/api/security/pin',
          {
            method: 'POST',
            body: JSON.stringify(params),
          }
        );
        if (res.token) {
          this.sessionToken = res.token;
        } else if (params.action === 'disable') {
          this.sessionToken = null;
        }
        return { meta: res.meta };
      },
      async () => {
        const res = await this.localVault.setSecurityPin(params);
        if (params.action === 'set') {
          this.sessionToken = 'local-unlocked';
        } else {
          this.sessionToken = null;
        }
        return res;
      }
    );
  }

  uploadImage(dataUrl: string): Promise<{ imageUrl: string }> {
    return this.withMode(
      () =>
        this.request('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        }),
      () => this.localVault.uploadImage(dataUrl)
    );
  }

  exportBackup(): Promise<unknown> {
    return this.withMode(
      () => this.request('/api/export'),
      () => this.localVault.exportBackup()
    );
  }

  async resetVault(): Promise<StateResponse> {
    return this.withMode(
      async () => {
        const res = await this.request<StateResponse>('/api/reset', {
          method: 'POST',
        });
        this.sessionToken = null;
        return res;
      },
      async () => {
        const res = await this.localVault.resetVault();
        this.sessionToken = null;
        return res;
      }
    );
  }
}

export const api = new ApiClient();

export function createIdempotencyKey(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
