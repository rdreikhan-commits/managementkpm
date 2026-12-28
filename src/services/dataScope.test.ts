import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLocalInspeksiMobil,
  addLocalPerbaikan,
  buildEmptyPortalData,
  mergeAccountsIntoPortalData,
} from './localStore';
import {
  getAccountContributionCounts,
  isManagementScopeRole,
  scopePortalDataForAccount,
} from './dataScope';
import { provisionTeamAccountPack, loadStoredAccounts, type KeyValueStorage } from './auth';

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

test('hybrid data scoping merges all staff submissions into management dashboard while isolating staff views', async () => {
  const usersStore = createMemoryStorage();
  const sessionStore = createMemoryStorage();
  const dataStore = createMemoryStorage();

  await provisionTeamAccountPack(
    { password: 'Password123', autoSignInSuperAdmin: false },
    { users: usersStore, session: sessionStore }
  );

  let data = buildEmptyPortalData({ email: 'superadmin@kpmtrans.co.id', name: 'Super Admin KPM' });

  // Mekanik logs 1 repair
  data = addLocalPerbaikan(
    data,
    { email: 'mekanik@kpmtrans.co.id', name: 'Mekanik Bengkel' },
    {
      tanggalMasuk: '28/12/2026',
      noBody: 'KPM107',
      kmKendaraan: 52000,
      jenisPerbaikan: 'Rem',
      keluhan: 'Rem bunyi',
      kerusakan: 'Kampas tipis',
      tindakan: 'Ganti kampas',
      namaBengkel: 'Bengkel KPM',
      biayaSparepart: 500000,
      biayaJasa: 200000,
      status: 'PROSES',
      linkDokumentasi: '',
      keterangan: '',
    },
    dataStore
  ).data;

  // Supir logs 1 repair & 1 vehicle inspection
  data = addLocalPerbaikan(
    data,
    { email: 'supir@kpmtrans.co.id', name: 'Pengemudi KPM' },
    {
      tanggalMasuk: '28/12/2026',
      noBody: 'KPM108',
      kmKendaraan: 49000,
      jenisPerbaikan: 'AC',
      keluhan: 'AC kurang dingin',
      kerusakan: 'Filter kotor',
      tindakan: 'Bersihkan filter',
      namaBengkel: 'Bengkel AC',
      biayaSparepart: 150000,
      biayaJasa: 100000,
      status: 'SELESAI',
      linkDokumentasi: '',
      keterangan: '',
    },
    dataStore
  ).data;

  data = addLocalInspeksiMobil(
    data,
    { email: 'supir@kpmtrans.co.id', name: 'Pengemudi KPM' },
    {
      tanggal: '28/12/2026',
      mingguKe: 'Minggu 4',
      noBody: 'KPM108',
      kmKendaraan: 49000,
      aspek: Array(9).fill('BAIK'),
      petugas: 'Pengemudi KPM',
      keterangan: '',
    },
    dataStore
  );

  data = mergeAccountsIntoPortalData(data, loadStoredAccounts(usersStore));

  assert.equal(isManagementScopeRole('SUPER_ADMIN'), true);
  assert.equal(isManagementScopeRole('MANAGER_OPS'), true);
  assert.equal(isManagementScopeRole('MEKANIK'), false);
  assert.equal(isManagementScopeRole('SUPIR'), false);

  // Admin sees all records unified
  const adminAll = scopePortalDataForAccount(data, {
    activeRole: 'SUPER_ADMIN',
    actorEmail: 'superadmin@kpmtrans.co.id',
    actorName: 'Super Admin KPM',
    filterAccountEmail: 'ALL',
  });
  assert.equal(adminAll.perbaikan.length, 2);
  assert.equal(adminAll.inspeksiMobil.length, 1);

  // Admin filtering by Mekanik sees only Mekanik's repair
  const adminFilteredMekanik = scopePortalDataForAccount(data, {
    activeRole: 'SUPER_ADMIN',
    actorEmail: 'superadmin@kpmtrans.co.id',
    actorName: 'Super Admin KPM',
    filterAccountEmail: 'mekanik@kpmtrans.co.id',
  });
  assert.equal(adminFilteredMekanik.perbaikan.length, 1);
  assert.equal(adminFilteredMekanik.perbaikan[0].noBody, 'KPM107');
  assert.equal(adminFilteredMekanik.inspeksiMobil.length, 0);

  // Supir sees only their own records even if filterAccountEmail tries to widen scope
  const supirScoped = scopePortalDataForAccount(data, {
    activeRole: 'SUPIR',
    actorEmail: 'supir@kpmtrans.co.id',
    actorName: 'Pengemudi KPM',
    filterAccountEmail: 'mekanik@kpmtrans.co.id',
  });
  assert.equal(supirScoped.perbaikan.length, 1);
  assert.equal(supirScoped.perbaikan[0].noBody, 'KPM108');
  assert.equal(supirScoped.inspeksiMobil.length, 1);

  // Contribution counts aggregate accurately per account
  const counts = getAccountContributionCounts(data);
  assert.equal(counts['mekanik@kpmtrans.co.id'], 1);
  assert.equal(counts['supir@kpmtrans.co.id'], 2);
  assert.equal(counts['viewer@kpmtrans.co.id'], 0);
});
