import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ServerAuthError, ServerAuthStore } from './authStore';

test('ServerAuthStore registers, rejects duplicate email, hashes passwords, authenticates, persists profile/worldCode, and revokes sessions', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mahigo-auth-test-'));
  try {
    const store = new ServerAuthStore(tmpDir);

    const reg = await store.register({
      email: 'Player@Mahigo.Test',
      password: 'strongpassword123',
      displayName: 'Mahir',
      worldCode: 'WLDmahigo-test123',
    });
    assert.equal(reg.user.email, 'player@mahigo.test');
    assert.equal(reg.user.displayName, 'Mahir');
    assert.equal(reg.user.worldCode, 'WLDmahigo-test123');
    assert.equal((reg.user as unknown as Record<string, unknown>).passwordHash, undefined);
    assert.equal((reg.user as unknown as Record<string, unknown>).passwordSalt, undefined);

    // Ensure disk file never stores plaintext password
    const rawDisk = fs.readFileSync(path.join(tmpDir, 'auth-store.json'), 'utf8');
    assert.equal(rawDisk.includes('strongpassword123'), false);
    assert.equal(rawDisk.includes(reg.token), false);

    // Duplicate email rejected with 409
    await assert.rejects(
      () => store.register({ email: 'player@mahigo.test', password: 'otherpassword' }),
      (err: unknown) => err instanceof ServerAuthError && err.status === 409 && err.code === 'email_already_in_use',
    );

    // Wrong password rejected with 401
    await assert.rejects(
      () => store.login({ email: 'player@mahigo.test', password: 'wrongpassword' }),
      (err: unknown) => err instanceof ServerAuthError && err.status === 401,
    );

    // Correct password succeeds
    const loggedIn = await store.login({
      email: 'player@mahigo.test',
      password: 'strongpassword123',
    });
    assert.equal(loggedIn.user.uid, reg.user.uid);

    // Profile update scoped to valid Bearer token
    const updated = store.updateProfileByToken(loggedIn.token, {
      worldCode: 'WLDmahigo-updated99',
      progress: { azureCoins: 500, ownedBuildings: ['home'], inventory: [] },
    });
    assert.equal(updated?.worldCode, 'WLDmahigo-updated99');
    assert.equal(updated?.progress?.azureCoins, 500);

    // Invalid token denied
    assert.equal(store.getUserByToken('bogus-token-value-123456789'), null);

    // Revoking token signs out
    store.revokeToken(loggedIn.token);
    assert.equal(store.getUserByToken(loggedIn.token), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
