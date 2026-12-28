import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteLocalAccount,
  generateSaltHex,
  getActiveSession,
  hashPassword,
  hasSuperAdmin,
  loadStoredAccounts,
  needsInitialAdminSetup,
  registerLocalAccount,
  setupInitialAdmin,
  signInWithCredentials,
  signOutLocal,
  upsertLocalAccount,
  validateIdentifier,
  validatePassword,
  verifyPassword,
  type KeyValueStorage,
} from './auth';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('identifier and password validators enforce safe constraints', () => {
  assert.ok(validateIdentifier(''));
  assert.ok(validateIdentifier('ab'));
  assert.ok(validateIdentifier('user name'));
  assert.equal(validateIdentifier('admin@kpmtrans.co.id'), null);
  assert.equal(validateIdentifier('admin_kpm'), null);

  assert.ok(validatePassword(''));
  assert.ok(validatePassword('12345'));
  assert.equal(validatePassword('123456'), null);
});

test('PBKDF2 hashing produces unique salted hashes and verifies accurately', async () => {
  const salt1 = generateSaltHex();
  const salt2 = generateSaltHex();
  assert.notEqual(salt1, salt2);

  const hash1 = await hashPassword('Rahasia123', salt1);
  const hash2 = await hashPassword('Rahasia123', salt2);
  assert.notEqual(hash1, hash2);

  assert.equal(
    await verifyPassword('Rahasia123', { passwordHash: hash1, salt: salt1, iterations: 100_000 }),
    true
  );
  assert.equal(
    await verifyPassword('SalahPass', { passwordHash: hash1, salt: salt1, iterations: 100_000 }),
    false
  );
});

test('first-run admin setup creates locked SUPER_ADMIN and supports login/logout', async () => {
  const users = createMemoryStorage();
  const session = createMemoryStorage();

  assert.equal(needsInitialAdminSetup(users), true);

  const admin = await setupInitialAdmin(
    { nama: 'Admin Utama', identifier: 'Admin@KPM.id', password: 'Password123' },
    { users, session }
  );
  assert.equal(admin.email, 'admin@kpm.id');
  assert.equal(admin.role, 'SUPER_ADMIN');
  assert.equal(needsInitialAdminSetup(users), false);

  // Second first-run setup attempt must fail
  await assert.rejects(
    () =>
      setupInitialAdmin(
        { nama: 'Hacker', identifier: 'evil@kpm.id', password: 'Password123' },
        { users, session }
      ),
    /sudah dibuat/
  );

  // Session persists and does not leak password hash
  const active = getActiveSession(session, users);
  assert.ok(active);
  assert.equal(active.email, 'admin@kpm.id');
  assert.equal(JSON.stringify(active).includes('passwordHash'), false);

  // Sign out clears session
  signOutLocal(session);
  assert.equal(getActiveSession(session, users), null);

  // Wrong password rejected
  await assert.rejects(
    () => signInWithCredentials('admin@kpm.id', 'salah999', { users, session }),
    /salah/
  );

  // Correct password succeeds (case-insensitive email)
  const relogin = await signInWithCredentials('ADMIN@kpm.id', 'Password123', { users, session });
  assert.equal(relogin.email, 'admin@kpm.id');
});

test('staff account creation, password reset, deactivation, and deletion', async () => {
  const users = createMemoryStorage();
  const session = createMemoryStorage();

  await setupInitialAdmin(
    { nama: 'Super Admin', identifier: 'superadmin', password: 'Password123' },
    { users, session }
  );

  // New staff requires password
  await assert.rejects(
    () =>
      upsertLocalAccount(
        {
          email: 'mekanik1',
          nama: 'Budi Mekanik',
          role: 'MEKANIK',
          allowedTabs: ['dashboard', 'perbaikan'],
          status: 'AKTIF',
        },
        users
      ),
    /Password akun baru wajib diisi/
  );

  await upsertLocalAccount(
    {
      email: 'mekanik1',
      nama: 'Budi Mekanik',
      role: 'MEKANIK',
      allowedTabs: ['dashboard', 'perbaikan'],
      status: 'AKTIF',
      password: 'MekanikPass1',
    },
    users
  );

  const staff = await signInWithCredentials('mekanik1', 'MekanikPass1', { users, session });
  assert.equal(staff.role, 'MEKANIK');
  assert.deepEqual(staff.allowedTabs, ['dashboard', 'perbaikan']);

  // Reset password & deactivate
  await upsertLocalAccount(
    {
      email: 'mekanik1',
      previousEmail: 'mekanik1',
      nama: 'Budi Mekanik',
      role: 'MEKANIK',
      allowedTabs: ['dashboard', 'perbaikan'],
      status: 'NONAKTIF',
      password: 'NewPass456',
    },
    users
  );

  await assert.rejects(
    () => signInWithCredentials('mekanik1', 'MekanikPass1', { users, session }),
    /salah/
  );
  await assert.rejects(
    () => signInWithCredentials('mekanik1', 'NewPass456', { users, session }),
    /dinonaktifkan/
  );

  // Cannot delete active self
  assert.throws(() => deleteLocalAccount('superadmin', 'superadmin', users), /sedang aktif/);

  // Deleting staff succeeds
  deleteLocalAccount('mekanik1', 'superadmin', users);
  assert.equal(loadStoredAccounts(users).length, 1);
});

test('self-registration separates accounts by role and protects Super Admin claim', async () => {
  const users = createMemoryStorage();
  const session = createMemoryStorage();

  assert.equal(hasSuperAdmin(users), false);

  // User can register a non-admin account first (no forced first-run admin setup)
  const mekanik = await registerLocalAccount(
    {
      nama: 'Rudi Mekanik',
      identifier: 'rudi.mekanik',
      password: 'Password123',
      role: 'MEKANIK',
    },
    { users, session }
  );
  assert.equal(mekanik.role, 'MEKANIK');
  assert.equal(mekanik.allowedTabs.includes('hak_akses'), false);
  assert.equal(hasSuperAdmin(users), false);

  // Duplicate username rejected case-insensitively
  await assert.rejects(
    () =>
      registerLocalAccount(
        {
          nama: 'Duplikat',
          identifier: 'RUDI.MEKANIK',
          password: 'Password123',
          role: 'SUPIR',
        },
        { users, session }
      ),
    /sudah terdaftar/
  );

  // First Super Admin registration succeeds
  const admin = await registerLocalAccount(
    {
      nama: 'Admin KPM',
      identifier: 'admin@kpmtrans.co.id',
      password: 'AdminPass123',
      role: 'SUPER_ADMIN',
    },
    { users, session }
  );
  assert.equal(admin.role, 'SUPER_ADMIN');
  assert.equal(hasSuperAdmin(users), true);

  // Second self-registered Super Admin is blocked to prevent privilege escalation
  await assert.rejects(
    () =>
      registerLocalAccount(
        {
          nama: 'Admin Lain',
          identifier: 'admin2@kpmtrans.co.id',
          password: 'AdminPass123',
          role: 'SUPER_ADMIN',
        },
        { users, session }
      ),
    /Super Admin sudah terdaftar/
  );

  // Another separated role (Supir) can still self-register cleanly
  const supir = await registerLocalAccount(
    {
      nama: 'Dedi Supir',
      identifier: 'dedi.supir',
      password: 'SupirPass123',
      role: 'SUPIR',
    },
    { users, session }
  );
  assert.equal(supir.role, 'SUPIR');
  assert.equal(supir.allowedTabs.includes('hak_akses'), false);
  assert.equal(loadStoredAccounts(users).length, 3);

  // Switching login isolates role and menu permissions per account
  const reMekanik = await signInWithCredentials('rudi.mekanik', 'Password123', { users, session });
  assert.equal(reMekanik.role, 'MEKANIK');
  assert.equal(reMekanik.email, 'rudi.mekanik');
});

test('provisionTeamAccountPack creates all 7 separated roles with unique salts and skips duplicates', async () => {
  const { getMissingTeamPresets, provisionTeamAccountPack, TEAM_ACCOUNT_PRESETS } = await import('./auth');
  const users = createMemoryStorage();
  const session = createMemoryStorage();

  assert.equal(getMissingTeamPresets(users).length, TEAM_ACCOUNT_PRESETS.length);

  // Rejects weak password
  await assert.rejects(
    () => provisionTeamAccountPack({ password: '123' }, { users, session }),
    /minimal 6 karakter/
  );

  // Creates all 7 accounts and signs in Super Admin
  const res = await provisionTeamAccountPack(
    { password: 'TimKpm2026!', autoSignInSuperAdmin: true },
    { users, session }
  );
  assert.equal(res.created.length, 7);
  assert.equal(res.skipped.length, 0);
  assert.equal(res.sessionUser?.role, 'SUPER_ADMIN');
  assert.equal(getMissingTeamPresets(users).length, 0);

  // Every account gets a unique random salt
  const salts = new Set(res.created.map((a) => a.salt));
  assert.equal(salts.size, 7);

  // Re-running pack skips all existing accounts
  await assert.rejects(
    () => provisionTeamAccountPack({ password: 'TimKpm2026!' }, { users, session }),
    /sudah terdaftar/
  );

  // Each role account can sign in independently with isolated tabs
  const supirLogin = await signInWithCredentials('supir@kpmtrans.co.id', 'TimKpm2026!', {
    users,
    session,
  });
  assert.equal(supirLogin.role, 'SUPIR');
  assert.equal(supirLogin.allowedTabs.includes('hak_akses'), false);

  const mekanikLogin = await signInWithCredentials('mekanik@kpmtrans.co.id', 'TimKpm2026!', {
    users,
    session,
  });
  assert.equal(mekanikLogin.role, 'MEKANIK');
  assert.equal(mekanikLogin.allowedTabs.includes('perbaikan'), true);
});


