import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeededPortalData, buildEmptyPortalData } from '../services/localStore';
import { buildPortalPdfDocument, buildSingleModulePdfDocument } from './pdfExport';
import type { SingleExportSheetKey } from './excelExport';
import {
  chooseBestPortalSnapshot,
  hasMeaningfulPortalData,
  mergePersistedAccounts,
} from '../services/persistentClient';
import type { StoredUserAccount } from '../services/auth';

test('buildPortalPdfDocument produces valid multi-page PDF bytes', () => {
  const data = buildSeededPortalData({ email: 'admin@kpmtrans.local', name: 'Admin KPM' });
  const doc = buildPortalPdfDocument(data);
  const bytes = doc.output('arraybuffer');
  assert.ok(bytes.byteLength > 2000, 'Expected non-trivial PDF byte length');
  assert.ok(doc.getNumberOfPages() >= 2, 'Expected multiple pages for seeded report');
});

test('buildSingleModulePdfDocument generates valid PDF for all 7 modules', () => {
  const data = buildSeededPortalData({ email: 'admin@kpmtrans.local', name: 'Admin KPM' });
  const keys: SingleExportSheetKey[] = [
    'kendaraan',
    'supir',
    'perbaikan',
    'kecelakaan',
    'inspeksi_mobil',
    'inspeksi_pengemudi',
    'evaluasi_pengemudi',
  ];

  for (const key of keys) {
    const doc = buildSingleModulePdfDocument(data, key);
    const bytes = doc.output('arraybuffer');
    assert.ok(bytes.byteLength > 1000, `Expected valid PDF output for module ${key}`);
  }
});

test('chooseBestPortalSnapshot picks newer timestamp and keeps data safe across refreshes', () => {
  const empty = buildEmptyPortalData();
  const seeded = buildSeededPortalData();

  assert.equal(hasMeaningfulPortalData(empty), false);
  assert.equal(hasMeaningfulPortalData(seeded), true);

  // Server has newer update than local -> pull from server
  const fromServer = chooseBestPortalSnapshot({
    localData: empty,
    localUpdatedAt: '2026-12-28T01:00:00.000Z',
    serverData: seeded,
    serverUpdatedAt: '2026-12-28T02:00:00.000Z',
  });
  assert.equal(fromServer.source, 'server');
  assert.equal(fromServer.shouldSaveToLocal, true);
  assert.equal(fromServer.chosen.kendaraan.length, seeded.kendaraan.length);

  // Local has newer update (e.g. edited offline) -> keep local and push to server
  const fromLocal = chooseBestPortalSnapshot({
    localData: seeded,
    localUpdatedAt: '2026-12-28T03:00:00.000Z',
    serverData: empty,
    serverUpdatedAt: '2026-12-28T02:00:00.000Z',
  });
  assert.equal(fromLocal.source, 'local');
  assert.equal(fromLocal.shouldPushToServer, true);
  assert.equal(fromLocal.chosen.kendaraan.length, seeded.kendaraan.length);
});

test('mergePersistedAccounts combines accounts and keeps newest version by updatedAt', () => {
  const baseAcc = (overrides: Partial<StoredUserAccount>): StoredUserAccount => ({
    id: 'u1',
    email: 'staf@kpmtrans.local',
    nama: 'Staf Lama',
    role: 'MEKANIK',
    allowedTabs: ['dashboard', 'master_armada'],
    status: 'AKTIF',
    passwordHash: 'abc',
    salt: '123',
    iterations: 100000,
    createdAt: '2026-12-28T01:00:00.000Z',
    updatedAt: '2026-12-28T01:00:00.000Z',
    ...overrides,
  });

  const merged = mergePersistedAccounts(
    [
      baseAcc({ nama: 'Staf Lokal Baru', updatedAt: '2026-12-28T05:00:00.000Z' }),
      baseAcc({ id: 'u2', email: 'mekanik@kpmtrans.local', nama: 'Mekanik', role: 'MEKANIK' }),
    ],
    [
      baseAcc({ nama: 'Staf Server Lama', updatedAt: '2026-12-28T02:00:00.000Z' }),
      baseAcc({ id: 'u3', email: 'manager@kpmtrans.local', nama: 'Manager', role: 'MANAGER_OPS' }),
    ]
  );

  assert.equal(merged.length, 3);
  const staf = merged.find((a) => a.email === 'staf@kpmtrans.local');
  assert.equal(staf?.nama, 'Staf Lokal Baru');
});
