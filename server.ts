import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import {
  addIncome,
  adjustBalance,
  computeMetrics,
  createWishlistGoal,
  deleteWishlistGoal,
  depositToGoal,
  FinanceValidationError,
  IncomeCategory,
  initializeAccount,
  parseNumericInput,
  purchaseGoal,
  updateWishlistGoal,
  withdrawFromGoal,
} from './src/lib/finance';
import { EncryptedVaultStore, VaultAuthError } from './server/vault';

dotenv.config();

const PORT = 3000;
const app = express();
const vault = new EncryptedVaultStore();

app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireVaultSession(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!vault.verifySessionToken(token)) {
    res.status(401).json({
      error: 'Sesi terkunci. Silakan masukkan PIN keamanan SavingMoney Anda.',
      code: 'VAULT_LOCKED',
    });
    return;
  }
  next();
}

function handleApiError(err: unknown, res: Response): void {
  if (err instanceof FinanceValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof VaultAuthError) {
    res.status(401).json({ error: err.message });
    return;
  }
  console.error('SavingMoney server error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan internal saat memproses data terenkripsi.' });
}

app.get('/api/status', (_req, res) => {
  try {
    const pinEnabled = vault.isPinEnabled();
    const { state } = vault.loadState();
    res.json({
      initialized: state.isInitialized,
      pinEnabled,
      algorithm: 'AES-256-GCM',
    });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/auth/unlock', (req, res) => {
  try {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    if (!vault.verifyPin(pin)) {
      res.status(401).json({ error: 'PIN keamanan tidak sesuai.' });
      return;
    }
    const token = vault.issueSessionToken();
    res.json({ token });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/state', requireVaultSession, (_req, res) => {
  try {
    const { state, meta } = vault.loadState();
    res.json({
      state,
      metrics: computeMetrics(state),
      meta,
    });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/initialize', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const seedDemo = Boolean(req.body?.seedDemo);
      const initialBalance = seedDemo ? 500000 : parseNumericInput(req.body?.initialBalance ?? 0);
      const userName = typeof req.body?.userName === 'string' ? req.body.userName : undefined;
      const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

      const nextState = initializeAccount(state, {
        initialBalance: Number.isNaN(initialBalance) ? -1 : initialBalance,
        userName,
        seedDemo,
      });

      let meta = vault.saveState(nextState);
      let token: string | undefined;
      if (pin.length > 0) {
        meta = vault.setPin(pin);
        token = vault.issueSessionToken();
      }

      return {
        state: nextState,
        metrics: computeMetrics(nextState),
        meta,
        token,
      };
    });
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/wishlist', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const name = typeof req.body?.name === 'string' ? req.body.name : '';
      const targetPrice = parseNumericInput(req.body?.targetPrice ?? '');
      const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl : undefined;

      const created = createWishlistGoal(state, { name, targetPrice, imageUrl });
      const meta = vault.saveState(created.state);
      return {
        goal: created.goal,
        state: created.state,
        metrics: computeMetrics(created.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.patch('/api/wishlist/:id', requireVaultSession, async (req, res) => {
  try {
    const goalId = String(req.params.id ?? '');
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const name = typeof req.body?.name === 'string' ? req.body.name : '';
      const targetPrice = parseNumericInput(req.body?.targetPrice ?? '');
      const imageUrl =
        req.body?.imageUrl === null
          ? null
          : typeof req.body?.imageUrl === 'string'
            ? req.body.imageUrl
            : undefined;

      const updated = updateWishlistGoal(state, { goalId, name, targetPrice, imageUrl });
      const meta = vault.saveState(updated.state);
      return {
        goal: updated.goal,
        state: updated.state,
        metrics: computeMetrics(updated.state),
        meta,
      };
    });
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.delete('/api/wishlist/:id', requireVaultSession, async (req, res) => {
  try {
    const goalId = String(req.params.id ?? '');
    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const deleted = deleteWishlistGoal(state, { goalId, idempotencyKey });
      const meta = vault.saveState(deleted.state);
      return {
        refundedAmount: deleted.refundedAmount,
        state: deleted.state,
        metrics: computeMetrics(deleted.state),
        meta,
      };
    });
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/transactions/income', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const amount = parseNumericInput(req.body?.amount ?? '');
      const incomeCategory = req.body?.incomeCategory as IncomeCategory;
      const description = typeof req.body?.description === 'string' ? req.body.description : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

      const added = addIncome(state, {
        amount,
        incomeCategory,
        description,
        idempotencyKey,
      });
      const meta = vault.saveState(added.state);
      return {
        transaction: added.transaction,
        state: added.state,
        metrics: computeMetrics(added.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/transactions/deposit', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const goalId = typeof req.body?.goalId === 'string' ? req.body.goalId : '';
      const amount = parseNumericInput(req.body?.amount ?? '');
      const description = typeof req.body?.description === 'string' ? req.body.description : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

      const deposited = depositToGoal(state, {
        goalId,
        amount,
        description,
        idempotencyKey,
      });
      const meta = vault.saveState(deposited.state);
      return {
        transaction: deposited.transaction,
        goal: deposited.goal,
        justAchieved: deposited.justAchieved,
        state: deposited.state,
        metrics: computeMetrics(deposited.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/transactions/withdraw', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const goalId = typeof req.body?.goalId === 'string' ? req.body.goalId : '';
      const amount = parseNumericInput(req.body?.amount ?? '');
      const description = typeof req.body?.description === 'string' ? req.body.description : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

      const withdrawn = withdrawFromGoal(state, {
        goalId,
        amount,
        description,
        idempotencyKey,
      });
      const meta = vault.saveState(withdrawn.state);
      return {
        transaction: withdrawn.transaction,
        goal: withdrawn.goal,
        state: withdrawn.state,
        metrics: computeMetrics(withdrawn.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/transactions/purchase', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const goalId = typeof req.body?.goalId === 'string' ? req.body.goalId : '';
      const description = typeof req.body?.description === 'string' ? req.body.description : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

      const purchased = purchaseGoal(state, {
        goalId,
        description,
        idempotencyKey,
      });
      const meta = vault.saveState(purchased.state);
      return {
        transaction: purchased.transaction,
        goal: purchased.goal,
        state: purchased.state,
        metrics: computeMetrics(purchased.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/transactions/adjust', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const { state } = vault.loadState();
      const direction = req.body?.direction === 'subtract' ? 'subtract' : 'add';
      const amount = parseNumericInput(req.body?.amount ?? '');
      const description = typeof req.body?.description === 'string' ? req.body.description : undefined;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;

      const adjusted = adjustBalance(state, {
        direction,
        amount,
        description,
        idempotencyKey,
      });
      const meta = vault.saveState(adjusted.state);
      return {
        transaction: adjusted.transaction,
        state: adjusted.state,
        metrics: computeMetrics(adjusted.state),
        meta,
      };
    });
    res.status(201).json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/security/pin', requireVaultSession, async (req, res) => {
  try {
    const result = await vault.withLock(() => {
      const action = req.body?.action;
      if (action === 'disable') {
        const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin : '';
        if (vault.isPinEnabled() && !vault.verifyPin(currentPin)) {
          throw new VaultAuthError('PIN saat ini tidak sesuai.');
        }
        const meta = vault.setPin(null);
        return { meta, token: undefined };
      }

      const newPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin : '';
      if (vault.isPinEnabled() && !vault.verifyPin(currentPin)) {
        throw new VaultAuthError('PIN saat ini tidak sesuai.');
      }
      const meta = vault.setPin(newPin);
      const token = vault.issueSessionToken();
      return { meta, token };
    });
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/upload', requireVaultSession, (req, res) => {
  try {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Format gambar harus JPEG, PNG, atau WebP yang valid.' });
      return;
    }

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Ukuran gambar maksimal adalah 2,5 MB.' });
      return;
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const uploadsDir = path.resolve(vault.getUploadsDir());
    const targetPath = path.resolve(uploadsDir, filename);

    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer, { mode: 0o600 });
    res.status(201).json({ imageUrl: `/api/uploads/${filename}` });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.get('/api/uploads/:filename', (req, res) => {
  try {
    const filename = path.basename(String(req.params.filename ?? ''));
    if (!/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(404).end();
      return;
    }
    const uploadsDir = path.resolve(vault.getUploadsDir());
    const resolvedPath = path.resolve(uploadsDir, filename);
    if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolvedPath);
  } catch {
    res.status(404).end();
  }
});

app.get('/api/export', requireVaultSession, (_req, res) => {
  try {
    const { state, meta } = vault.loadState();
    res.json({
      exportedAt: new Date().toISOString(),
      security: meta,
      data: state,
    });
  } catch (err) {
    handleApiError(err, res);
  }
});

app.post('/api/reset', requireVaultSession, async (_req, res) => {
  try {
    const result = await vault.withLock(() => {
      const meta = vault.resetVault();
      const { state } = vault.loadState();
      return {
        state,
        metrics: computeMetrics(state),
        meta,
      };
    });
    res.json(result);
  } catch (err) {
    handleApiError(err, res);
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api')) {
    const type = (err as { type?: string })?.type;
    if (type === 'entity.too.large') {
      res.status(413).json({ error: 'Ukuran data atau gambar melebihi batas maksimal (4 MB).' });
      return;
    }
    if (type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Format payload JSON tidak valid.' });
      return;
    }
    handleApiError(err, res);
    return;
  }
  next(err);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SavingMoney server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
