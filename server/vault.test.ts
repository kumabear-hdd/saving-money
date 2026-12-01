import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDemoSeedState } from '../src/lib/finance';
import { EncryptedVaultStore } from './vault';

test('AES-256-GCM vault encrypts at rest, detects tampering, and verifies PIN', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'savingmoney-vault-'));
  try {
    const store = new EncryptedVaultStore(tempDir);
    const seed = createDemoSeedState();
    store.saveState(seed);

    // Ensure raw disk file does NOT contain plaintext financial strings
    const rawFile = fs.readFileSync(path.join(tempDir, 'savingmoney.vault.json'), 'utf8');
    assert.equal(rawFile.includes('Sepatu Lari Minimalis'), false);
    assert.equal(rawFile.includes('500000'), false);
    assert.equal(rawFile.includes('"algorithm": "aes-256-gcm"'), true);

    // Decryption restores exact state
    const loaded = store.loadState();
    assert.equal(loaded.state.initialBalance, 500000);
    assert.equal(loaded.state.wishlist.length, 3);
    assert.equal(loaded.meta.encryptedAtRest, true);

    // PIN setup & verification
    store.setPin('123456');
    assert.equal(store.isPinEnabled(), true);
    assert.equal(store.verifyPin('123456'), true);
    assert.equal(store.verifyPin('000000'), false);

    const token = store.issueSessionToken();
    assert.equal(store.verifySessionToken(token), true);
    assert.equal(store.verifySessionToken('invalid.token'), false);

    // Tampering ciphertext fails GCM auth tag check
    const parsed = JSON.parse(rawFile);
    parsed.ciphertext = parsed.ciphertext.replace(/^../, parsed.ciphertext.startsWith('aa') ? 'bb' : 'aa');
    assert.throws(() => store.decryptEnvelope(parsed));
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
