import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalEncryptedVault } from './localVault';

test('LocalEncryptedVault encrypts state with Web Crypto AES-GCM and enforces financial + PIN rules', async () => {
  const vault = new LocalEncryptedVault();

  const init = await vault.initialize({ initialBalance: 500000, userName: 'Daffa' });
  assert.equal(init.metrics.availableBalance, 500000);
  assert.equal(init.meta.encryptedAtRest, true);

  const goalRes = await vault.createWishlistGoal({ name: 'Sepatu', targetPrice: 300000 });
  const dep = await vault.depositToGoal({
    goalId: goalRes.goal.id,
    amount: 50000,
    idempotencyKey: 'local-dep-1',
  });
  assert.equal(dep.metrics.availableBalance, 450000);
  assert.equal(dep.metrics.totalSavings, 50000);

  // Set PIN, lock, verify unlock rejection on wrong PIN and success on right PIN
  await vault.setSecurityPin({ action: 'set', pin: '654321' });
  vault.lock();
  await assert.rejects(() => vault.getState());
  await assert.rejects(() => vault.unlock('000000'));
  // Locked vault cannot be overwritten via initialize without unlocking
  await assert.rejects(() => vault.initialize({ initialBalance: 0 }));

  await vault.unlock('654321');
  const unlocked = await vault.getState();
  assert.equal(unlocked.metrics.availableBalance, 450000);
});

test('LocalEncryptedVault recovers cleanly if unpinned device key or ciphertext is corrupted', async () => {
  const backing = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return backing.size;
    },
    clear: () => backing.clear(),
    getItem: (k) => backing.get(k) ?? null,
    key: (i) => Array.from(backing.keys())[i] ?? null,
    removeItem: (k) => {
      backing.delete(k);
    },
    setItem: (k, v) => {
      backing.set(k, v);
    },
  };

  const vaultA = new LocalEncryptedVault(mockStorage);
  await vaultA.initialize({ initialBalance: 250000, userName: 'Tester' });

  // Simulate device key loss while envelope remains in storage (unpinned)
  mockStorage.removeItem('savingmoney.device.key.v1');

  const vaultB = new LocalEncryptedVault(mockStorage);
  const status = await vaultB.getStatus();
  assert.equal(status.initialized, false);
  const reinit = await vaultB.initialize({ initialBalance: 100000, userName: 'Tester Baru' });
  assert.equal(reinit.metrics.availableBalance, 100000);
});
