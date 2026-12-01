import {
  addIncome,
  adjustBalance,
  computeMetrics,
  createEmptyState,
  createWishlistGoal,
  deleteWishlistGoal,
  depositToGoal,
  FinancialState,
  IncomeCategory,
  initializeAccount,
  purchaseGoal,
  updateWishlistGoal,
  withdrawFromGoal,
} from './finance';
import type { StateResponse, StatusResponse, VaultSecurityMeta } from './api';

const VAULT_STORAGE_KEY = 'savingmoney.encrypted.vault.v1';
const DEVICE_KEY_STORAGE_KEY = 'savingmoney.device.key.v1';

interface LocalEncryptedEnvelope {
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  salt: string;
  iv: string;
  ciphertext: string;
  pinHash?: string;
  pinSalt?: string;
  updatedAt: string;
}

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function assertWebCryptoAvailable(): void {
  if (
    typeof globalThis.crypto === 'undefined' ||
    typeof globalThis.crypto.subtle === 'undefined' ||
    typeof globalThis.crypto.getRandomValues !== 'function'
  ) {
    throw new Error(
      'Enkripsi Web Crypto tidak tersedia di konteks browser ini. Buka aplikasi melalui HTTPS atau localhost.'
    );
  }
}

export class LocalEncryptedVault {
  private readonly storage: Storage;
  private mutex: Promise<void> = Promise.resolve();
  private unlocked = false;

  constructor(storage?: Storage) {
    if (storage) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = new MemoryStorage();
    }
  }

  private getOrCreateDeviceSecret(): string {
    assertWebCryptoAvailable();
    const existing = this.storage.getItem(DEVICE_KEY_STORAGE_KEY);
    if (existing && existing.length >= 32) {
      return existing;
    }
    const raw = new Uint8Array(32);
    globalThis.crypto.getRandomValues(raw);
    const encoded = bytesToBase64(raw);
    try {
      this.storage.setItem(DEVICE_KEY_STORAGE_KEY, encoded);
    } catch {
      throw new Error(
        'Penyimpanan browser penuh atau diblokir. Aktifkan penyimpanan lokal untuk menyimpan data.'
      );
    }
    return encoded;
  }

  private async deriveAesKey(saltBytes: Uint8Array): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const secretBytes = encoder.encode(this.getOrCreateDeviceSecret());
    const baseKey = await globalThis.crypto.subtle.importKey(
      'raw',
      toArrayBuffer(secretBytes),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return globalThis.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(saltBytes),
        iterations: 100000,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  private async hashPin(pin: string, saltBase64?: string): Promise<{ pinHash: string; pinSalt: string }> {
    assertWebCryptoAvailable();
    const clean = pin.trim();
    if (clean.length < 4 || clean.length > 24) {
      throw new Error('PIN keamanan harus terdiri dari 4 hingga 24 karakter.');
    }
    const saltBytes = saltBase64
      ? base64ToBytes(saltBase64)
      : globalThis.crypto.getRandomValues(new Uint8Array(16));
    const encoder = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      toArrayBuffer(encoder.encode(clean)),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(saltBytes),
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return {
      pinHash: bytesToBase64(new Uint8Array(derivedBits)),
      pinSalt: bytesToBase64(saltBytes),
    };
  }

  private async encryptState(
    state: FinancialState,
    pinCreds?: { pinHash: string; pinSalt: string }
  ): Promise<LocalEncryptedEnvelope> {
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const key = await this.deriveAesKey(salt);
    const plaintext = new TextEncoder().encode(JSON.stringify(state));

    const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(plaintext)
    );

    return {
      version: 1,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
      ...(pinCreds ? { pinHash: pinCreds.pinHash, pinSalt: pinCreds.pinSalt } : {}),
      updatedAt: new Date().toISOString(),
    };
  }

  private async decryptEnvelope(envelope: LocalEncryptedEnvelope): Promise<FinancialState> {
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const key = await this.deriveAesKey(salt);

    const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext)
    );
    const text = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(text) as FinancialState;
  }

  private readEnvelope(): LocalEncryptedEnvelope | null {
    const raw = this.storage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LocalEncryptedEnvelope;
    } catch {
      return null;
    }
  }

  private writeEnvelope(envelope: LocalEncryptedEnvelope): void {
    try {
      this.storage.setItem(VAULT_STORAGE_KEY, JSON.stringify(envelope));
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        throw new Error(
          'Kapasitas penyimpanan browser penuh. Gunakan foto barang berukuran lebih kecil atau hapus item lama.'
        );
      }
      throw new Error('Gagal menyimpan data terenkripsi ke penyimpanan lokal browser.');
    }
  }

  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.mutex;
    let release!: () => void;
    this.mutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  private async loadInternal(): Promise<{
    state: FinancialState;
    meta: VaultSecurityMeta;
    envelope: LocalEncryptedEnvelope;
  }> {
    let envelope = this.readEnvelope();
    let state: FinancialState;

    if (!envelope) {
      state = createEmptyState();
      envelope = await this.encryptState(state);
      this.writeEnvelope(envelope);
    } else {
      try {
        state = await this.decryptEnvelope(envelope);
      } catch {
        if (!envelope.pinHash && !envelope.pinSalt) {
          state = createEmptyState();
          envelope = await this.encryptState(state);
          this.writeEnvelope(envelope);
        } else {
          throw new Error(
            'Data brankas lokal tidak dapat didekripsi. Jika masalah berlanjut, reset brankas dari Pengaturan.'
          );
        }
      }
    }

    return {
      state,
      envelope,
      meta: {
        algorithm: 'AES-256-GCM',
        keyDerivation: 'scrypt',
        encryptedAtRest: true,
        pinEnabled: Boolean(envelope.pinHash && envelope.pinSalt),
        lastSavedAt: envelope.updatedAt,
        transactionCount: state.transactions.length,
        wishlistCount: state.wishlist.length,
      },
    };
  }

  private async saveInternal(
    state: FinancialState,
    pinCreds?: { pinHash: string; pinSalt: string } | null
  ): Promise<StateResponse> {
    const existing = this.readEnvelope();
    const effectivePin =
      pinCreds === null
        ? undefined
        : pinCreds !== undefined
          ? pinCreds
          : existing?.pinHash && existing?.pinSalt
            ? { pinHash: existing.pinHash, pinSalt: existing.pinSalt }
            : undefined;

    const envelope = await this.encryptState(state, effectivePin);
    this.writeEnvelope(envelope);

    return {
      state,
      metrics: computeMetrics(state),
      meta: {
        algorithm: 'AES-256-GCM',
        keyDerivation: 'scrypt',
        encryptedAtRest: true,
        pinEnabled: Boolean(effectivePin),
        lastSavedAt: envelope.updatedAt,
        transactionCount: state.transactions.length,
        wishlistCount: state.wishlist.length,
      },
    };
  }

  private assertUnlocked(envelope: LocalEncryptedEnvelope): void {
    if (envelope.pinHash && envelope.pinSalt && !this.unlocked) {
      const err = new Error('Sesi terkunci. Silakan masukkan PIN keamanan SavingMoney Anda.') as Error & {
        code?: string;
        status?: number;
      };
      err.code = 'VAULT_LOCKED';
      err.status = 401;
      throw err;
    }
  }

  lock(): void {
    this.unlocked = false;
  }

  async getStatus(): Promise<StatusResponse> {
    const { state, meta } = await this.loadInternal();
    return {
      initialized: state.isInitialized,
      pinEnabled: meta.pinEnabled,
      algorithm: 'AES-256-GCM',
    };
  }

  async unlock(pin: string): Promise<void> {
    const envelope = this.readEnvelope();
    if (!envelope?.pinHash || !envelope?.pinSalt) {
      this.unlocked = true;
      return;
    }
    const candidate = await this.hashPin(pin, envelope.pinSalt);
    if (candidate.pinHash !== envelope.pinHash) {
      throw new Error('PIN keamanan tidak sesuai.');
    }
    this.unlocked = true;
  }

  async getState(): Promise<StateResponse> {
    const { state, meta, envelope } = await this.loadInternal();
    this.assertUnlocked(envelope);
    return {
      state,
      metrics: computeMetrics(state),
      meta,
    };
  }

  async initialize(params: {
    initialBalance?: number;
    userName?: string;
    pin?: string;
    seedDemo?: boolean;
  }): Promise<StateResponse> {
    return this.withLock(async () => {
      const existingEnvelope = this.readEnvelope();
      if (existingEnvelope) {
        this.assertUnlocked(existingEnvelope);
      }
      let baseState = createEmptyState();
      if (existingEnvelope) {
        try {
          baseState = await this.decryptEnvelope(existingEnvelope);
        } catch {
          baseState = createEmptyState();
        }
      }
      const nextState = initializeAccount(baseState, {
        initialBalance: params.seedDemo ? 500000 : params.initialBalance ?? 0,
        userName: params.userName,
        seedDemo: params.seedDemo,
      });

      const pinTrimmed = params.pin?.trim();
      const pinCreds = pinTrimmed ? await this.hashPin(pinTrimmed) : null;
      if (pinCreds) {
        this.unlocked = true;
      }
      const res = await this.saveInternal(nextState, pinCreds);
      return {
        ...res,
        ...(pinCreds ? { token: 'local-unlocked' } : {}),
      };
    });
  }

  async createWishlistGoal(params: {
    name: string;
    targetPrice: number;
    imageUrl?: string;
  }): Promise<StateResponse & { goal: ReturnType<typeof createWishlistGoal>['goal'] }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const created = createWishlistGoal(state, params);
      const res = await this.saveInternal(created.state);
      return { ...res, goal: created.goal };
    });
  }

  async updateWishlistGoal(
    goalId: string,
    params: { name: string; targetPrice: number; imageUrl?: string | null }
  ): Promise<StateResponse & { goal: ReturnType<typeof updateWishlistGoal>['goal'] }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const updated = updateWishlistGoal(state, { goalId, ...params });
      const res = await this.saveInternal(updated.state);
      return { ...res, goal: updated.goal };
    });
  }

  async deleteWishlistGoal(
    goalId: string,
    idempotencyKey: string
  ): Promise<StateResponse & { refundedAmount: number }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const deleted = deleteWishlistGoal(state, { goalId, idempotencyKey });
      const res = await this.saveInternal(deleted.state);
      return { ...res, refundedAmount: deleted.refundedAmount };
    });
  }

  async addIncome(params: {
    amount: number;
    incomeCategory: IncomeCategory;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const added = addIncome(state, params);
      return this.saveInternal(added.state);
    });
  }

  async depositToGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: ReturnType<typeof depositToGoal>['goal']; justAchieved: boolean }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const deposited = depositToGoal(state, params);
      const res = await this.saveInternal(deposited.state);
      return { ...res, goal: deposited.goal, justAchieved: deposited.justAchieved };
    });
  }

  async withdrawFromGoal(params: {
    goalId: string;
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: ReturnType<typeof withdrawFromGoal>['goal'] }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const withdrawn = withdrawFromGoal(state, params);
      const res = await this.saveInternal(withdrawn.state);
      return { ...res, goal: withdrawn.goal };
    });
  }

  async purchaseGoal(params: {
    goalId: string;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse & { goal: ReturnType<typeof purchaseGoal>['goal'] }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const purchased = purchaseGoal(state, params);
      const res = await this.saveInternal(purchased.state);
      return { ...res, goal: purchased.goal };
    });
  }

  async adjustBalance(params: {
    direction: 'add' | 'subtract';
    amount: number;
    description?: string;
    idempotencyKey: string;
  }): Promise<StateResponse> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);
      const adjusted = adjustBalance(state, params);
      return this.saveInternal(adjusted.state);
    });
  }

  async setSecurityPin(params: {
    action: 'set' | 'disable';
    pin?: string;
    currentPin?: string;
  }): Promise<{ meta: VaultSecurityMeta }> {
    return this.withLock(async () => {
      const { state, envelope } = await this.loadInternal();
      this.assertUnlocked(envelope);

      if (envelope.pinHash && envelope.pinSalt) {
        const current = await this.hashPin(params.currentPin || '', envelope.pinSalt);
        if (current.pinHash !== envelope.pinHash) {
          throw new Error('PIN saat ini tidak sesuai.');
        }
      }

      if (params.action === 'disable') {
        this.unlocked = false;
        const res = await this.saveInternal(state, null);
        return { meta: res.meta };
      }

      const pinCreds = await this.hashPin(params.pin || '');
      this.unlocked = true;
      const res = await this.saveInternal(state, pinCreds);
      return { meta: res.meta };
    });
  }

  async uploadImage(dataUrl: string): Promise<{ imageUrl: string }> {
    if (!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
      throw new Error('Format gambar harus JPEG, PNG, atau WebP yang valid.');
    }
    if (dataUrl.length > 3.5 * 1024 * 1024) {
      throw new Error('Ukuran gambar maksimal adalah 2,5 MB.');
    }
    return { imageUrl: dataUrl };
  }

  async exportBackup(): Promise<unknown> {
    const { state, meta, envelope } = await this.loadInternal();
    this.assertUnlocked(envelope);
    return {
      exportedAt: new Date().toISOString(),
      security: meta,
      data: state,
    };
  }

  async resetVault(): Promise<StateResponse> {
    return this.withLock(async () => {
      this.unlocked = false;
      const empty = createEmptyState();
      return this.saveInternal(empty, null);
    });
  }
}
