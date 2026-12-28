import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PersistentJsonStore } from './persistentStore';

test('PersistentJsonStore persists portal data and accounts across reloads', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kpm-store-test-'));
  try {
    const storeA = new PersistentJsonStore(tmpDir);

    // Empty initially
    const initial = await storeA.readBootstrap();
    assert.equal(initial.portalData, null);
    assert.deepEqual(initial.accounts, []);

    // Save portal data & accounts
    const sampleData = {
      kendaraan: [{ idKendaraan: 'KND-001', noBody: 'KPM101', noPolisi: 'B 1234 KPM' }],
      supir: [{ idSupir: 'SPR-001', namaSupir: 'Budi Santoso' }],
      perbaikan: [],
    };
    const sampleAccounts = [
      {
        id: 'acc-1',
        email: 'admin@kpmtrans.local',
        nama: 'Super Admin',
        role: 'SUPER_ADMIN',
        status: 'AKTIF',
        passwordHash: 'deadbeef',
        salt: 'cafebabe',
      },
    ];

    const savedPortalUpdatedAt = await storeA.savePortalData(sampleData);
    assert.ok(typeof savedPortalUpdatedAt === 'string' && savedPortalUpdatedAt.length > 0);

    const savedAccUpdatedAt = await storeA.saveAccounts(sampleAccounts);
    assert.ok(typeof savedAccUpdatedAt === 'string' && savedAccUpdatedAt.length > 0);

    // Simulate fresh server restart reading from same directory
    const storeB = new PersistentJsonStore(tmpDir);
    const boot = await storeB.readBootstrap();

    assert.deepEqual(boot.portalData, sampleData);
    assert.deepEqual(boot.accounts, sampleAccounts);
    assert.equal(boot.updatedAt, savedPortalUpdatedAt);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('PersistentJsonStore serializes rapid concurrent writes safely', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kpm-store-race-'));
  try {
    const store = new PersistentJsonStore(tmpDir);

    await Promise.all([
      store.savePortalData({ kendaraan: [{ id: 1 }], supir: [] }),
      store.savePortalData({ kendaraan: [{ id: 1 }, { id: 2 }], supir: [] }),
      store.savePortalData({ kendaraan: [{ id: 1 }, { id: 2 }, { id: 3 }], supir: [] }),
    ]);

    const loaded = await store.readPortalData();
    assert.ok(loaded);
    assert.equal((loaded.data as { kendaraan: unknown[] }).kendaraan.length, 3);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
