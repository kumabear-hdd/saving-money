import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createEmptyState,
  FinancialState,
} from '../src/lib/finance';

export interface EncryptedVaultEnvelope {
  version: 1;
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  salt: string;
  iv: string;
  authTag: string;
  ciphertext: string;
  pinHash?: string;
  pinSalt?: string;
  updatedAt: string;
}

export interface VaultSecurityMeta {
  algorithm: 'AES-256-GCM';
  keyDerivation: 'scrypt';
  encryptedAtRest: boolean;
  pinEnabled: boolean;
  lastSavedAt: string;
  transactionCount: number;
  wishlistCount: number;
}

export class VaultAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultAuthError';
  }
}

export class EncryptedVaultStore {
  private readonly dataDir: string;
  private readonly vaultPath: string;
  private readonly keyPath: string;
  private readonly uploadsDir: string;
  private readonly sessionSecret: Buffer;
  private mutex: Promise<void> = Promise.resolve();

  constructor(baseDir = path.resolve(process.cwd(), 'data')) {
    this.dataDir = baseDir;
    this.vaultPath = path.join(this.dataDir, 'savingmoney.vault.json');
    this.keyPath = path.join(this.dataDir, '.master.key');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.sessionSecret = crypto.randomBytes(32);

    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    fs.mkdirSync(this.uploadsDir, { recursive: true, mode: 0o700 });
  }

  getUploadsDir(): string {
    return this.uploadsDir;
  }

  private getMasterSecret(): string {
    const envSecret = process.env.VAULT_ENCRYPTION_KEY?.trim();
    if (envSecret && envSecret.length >= 16) {
      return envSecret;
    }

    if (fs.existsSync(this.keyPath)) {
      return fs.readFileSync(this.keyPath, 'utf8').trim();
    }

    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(this.keyPath, generated, { mode: 0o600 });
    return generated;
  }

  private deriveAesKey(saltHex: string): Buffer {
    const salt = Buffer.from(saltHex, 'hex');
    return crypto.scryptSync(this.getMasterSecret(), salt, 32);
  }

  encryptPayload(state: FinancialState, pinCredentials?: { pinHash: string; pinSalt: string }): EncryptedVaultEnvelope {
    const salt = crypto.randomBytes(16).toString('hex');
    const iv = crypto.randomBytes(12);
    const key = this.deriveAesKey(salt);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    const plaintext = JSON.stringify(state);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      version: 1,
      algorithm: 'aes-256-gcm',
      kdf: 'scrypt',
      salt,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      ciphertext: encrypted.toString('hex'),
      ...(pinCredentials ? { pinHash: pinCredentials.pinHash, pinSalt: pinCredentials.pinSalt } : {}),
      updatedAt: new Date().toISOString(),
    };
  }

  decryptEnvelope(envelope: EncryptedVaultEnvelope): FinancialState {
    const key = this.deriveAesKey(envelope.salt);
    const iv = Buffer.from(envelope.iv, 'hex');
    const authTag = Buffer.from(envelope.authTag, 'hex');
    const ciphertext = Buffer.from(envelope.ciphertext, 'hex');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as FinancialState;
  }

  private readRawEnvelope(): EncryptedVaultEnvelope | null {
    if (!fs.existsSync(this.vaultPath)) {
      return null;
    }
    const raw = fs.readFileSync(this.vaultPath, 'utf8');
    return JSON.parse(raw) as EncryptedVaultEnvelope;
  }

  private writeEnvelopeAtomic(envelope: EncryptedVaultEnvelope): void {
    const tempPath = `${this.vaultPath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(envelope, null, 2), { mode: 0o600 });
    fs.renameSync(tempPath, this.vaultPath);
  }

  async withLock<T>(fn: () => Promise<T> | T): Promise<T> {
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

  isPinEnabled(): boolean {
    const env = this.readRawEnvelope();
    return Boolean(env?.pinHash && env?.pinSalt);
  }

  hashPin(pin: string): { pinHash: string; pinSalt: string } {
    const clean = pin.trim();
    if (clean.length < 4 || clean.length > 24) {
      throw new VaultAuthError('PIN keamanan harus terdiri dari 4 hingga 24 karakter.');
    }
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(clean, pinSalt, 64).toString('hex');
    return { pinHash: derived, pinSalt };
  }

  verifyPin(pin: string): boolean {
    const env = this.readRawEnvelope();
    if (!env?.pinHash || !env?.pinSalt) return true;
    const derived = crypto.scryptSync(pin.trim(), env.pinSalt, 64);
    const expected = Buffer.from(env.pinHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  issueSessionToken(): string {
    const payload = JSON.stringify({
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
      nonce: crypto.randomBytes(8).toString('hex'),
    });
    const encoded = Buffer.from(payload, 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }

  verifySessionToken(token: string | undefined): boolean {
    if (!this.isPinEnabled()) return true;
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as { exp: number };
      return typeof parsed.exp === 'number' && parsed.exp > Date.now();
    } catch {
      return false;
    }
  }

  loadState(): { state: FinancialState; meta: VaultSecurityMeta } {
    const envelope = this.readRawEnvelope();
    if (!envelope) {
      const empty = createEmptyState();
      const created = this.encryptPayload(empty);
      this.writeEnvelopeAtomic(created);
      return {
        state: empty,
        meta: {
          algorithm: 'AES-256-GCM',
          keyDerivation: 'scrypt',
          encryptedAtRest: true,
          pinEnabled: false,
          lastSavedAt: created.updatedAt,
          transactionCount: 0,
          wishlistCount: 0,
        },
      };
    }

    const state = this.decryptEnvelope(envelope);
    return {
      state,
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

  saveState(state: FinancialState): VaultSecurityMeta {
    const existing = this.readRawEnvelope();
    const pinCreds =
      existing?.pinHash && existing?.pinSalt
        ? { pinHash: existing.pinHash, pinSalt: existing.pinSalt }
        : undefined;
    const envelope = this.encryptPayload(state, pinCreds);
    this.writeEnvelopeAtomic(envelope);
    return {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'scrypt',
      encryptedAtRest: true,
      pinEnabled: Boolean(pinCreds),
      lastSavedAt: envelope.updatedAt,
      transactionCount: state.transactions.length,
      wishlistCount: state.wishlist.length,
    };
  }

  setPin(pin: string | null): VaultSecurityMeta {
    const current = this.loadState();
    const pinCreds = pin ? this.hashPin(pin) : undefined;
    const envelope = this.encryptPayload(current.state, pinCreds);
    this.writeEnvelopeAtomic(envelope);
    return {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'scrypt',
      encryptedAtRest: true,
      pinEnabled: Boolean(pinCreds),
      lastSavedAt: envelope.updatedAt,
      transactionCount: current.state.transactions.length,
      wishlistCount: current.state.wishlist.length,
    };
  }

  resetVault(): VaultSecurityMeta {
    const empty = createEmptyState();
    const envelope = this.encryptPayload(empty);
    this.writeEnvelopeAtomic(envelope);
    return {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'scrypt',
      encryptedAtRest: true,
      pinEnabled: false,
      lastSavedAt: envelope.updatedAt,
      transactionCount: 0,
      wishlistCount: 0,
    };
  }
}
