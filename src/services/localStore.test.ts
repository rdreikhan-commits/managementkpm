import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLocalEvaluasiPengemudi,
  addLocalInspeksiMobil,
  addLocalInspeksiPengemudi,
  addLocalInvestigasi,
  addLocalKecelakaan,
  addLocalKendaraan,
  addLocalPembayaran,
  addLocalPerbaikan,
  addLocalSupir,
  addLocalTanggungJawab,
  buildEmptyPortalData,
  buildSeededPortalData,
  clearLocalPortalData,
  completeLocalPerbaikan,
  deleteLocalKendaraan,
  deleteLocalSupir,
  isAllowedEvidenceMime,
  loadLocalPortalData,
  restoreLocalBackup,
  updateLocalKendaraan,
  updateLocalSupir,
  validateSafeEvidenceUrl,
} from './localStore';
import type { KeyValueStorage } from './auth';

function createMem(): KeyValueStorage {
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

const actor = { email: 'admin@kpm.id', name: 'Admin Test' };

test('fresh storage starts completely empty with zero dummy data', () => {
  const store = createMem();
  const empty = buildEmptyPortalData(actor);
  assert.equal(empty.kendaraan.length, 0);
  assert.equal(empty.supir.length, 0);
  assert.equal(empty.perbaikan.length, 0);
  assert.equal(empty.missingSheets.length, 0);

  const loaded = loadLocalPortalData(store, actor);
  assert.equal(loaded.kendaraan.length, 0);
  assert.equal(loaded.supir.length, 0);
  assert.equal(loaded.perbaikan.length, 0);
  assert.equal(loaded.kecelakaan.length, 0);
});

test('clearLocalPortalData wipes all operational records cleanly', () => {
  const store = createMem();
  const seeded = buildSeededPortalData(actor);
  assert.equal(seeded.kendaraan.length, 20);
  const cleared = clearLocalPortalData(actor, store);
  assert.equal(cleared.kendaraan.length, 0);
  assert.equal(cleared.supir.length, 0);
  assert.equal(cleared.perbaikan.length, 0);
  assert.equal(cleared.userLog[0].aktivitas, 'KOSONGKAN DATA');

  const reloaded = loadLocalPortalData(store, actor);
  assert.equal(reloaded.kendaraan.length, 0);
  assert.equal(reloaded.supir.length, 0);
});

test('seeded portal data contains 20 vehicles, 28 drivers, and initial repairs', () => {
  const seed = buildSeededPortalData(actor);
  assert.equal(seed.kendaraan.length, 20);
  assert.equal(seed.supir.length, 28);
  assert.equal(seed.perbaikan.length, 3);
  assert.equal(seed.missingSheets.length, 0);
});

test('adding and completing a repair updates vehicle status and odometer', () => {
  const store = createMem();
  const initial = buildSeededPortalData(actor);
  const { data: afterAdd, idPerbaikan } = addLocalPerbaikan(
    initial,
    actor,
    {
      tanggalMasuk: '27/12/2026',
      noBody: 'KPM107',
      kmKendaraan: 60000,
      jenisPerbaikan: 'Mesin',
      keluhan: 'Overheat',
      kerusakan: 'Radiator bocor',
      tindakan: 'Ganti selang radiator',
      namaBengkel: 'Bengkel A',
      biayaSparepart: 500000,
      biayaJasa: 250000,
      status: 'PROSES',
      linkDokumentasi: '',
      keterangan: 'Urgent',
    },
    store
  );

  const unit = afterAdd.kendaraan.find((v) => v.noBody === 'KPM107')!;
  assert.equal(unit.statusKendaraan, 'PERBAIKAN');
  assert.equal(unit.kmTerakhir, 60000);

  const addedRepair = afterAdd.perbaikan.find((r) => r.idPerbaikan === idPerbaikan)!;
  assert.equal(addedRepair.totalBiaya, 750000);

  const afterDone = completeLocalPerbaikan(afterAdd, actor, addedRepair, store);
  assert.equal(afterDone.kendaraan.find((v) => v.noBody === 'KPM107')!.statusKendaraan, 'AKTIF');
  assert.equal(
    afterDone.perbaikan.find((r) => r.idPerbaikan === idPerbaikan)!.status,
    'SELESAI'
  );
});

test('vehicle inspection, driver inspection, and driver evaluation score accurately', () => {
  const store = createMem();
  let state = buildSeededPortalData(actor);

  state = addLocalInspeksiMobil(
    state,
    actor,
    {
      tanggal: '27/12/2026',
      mingguKe: 'W4',
      noBody: 'KPM109',
      kmKendaraan: 70000,
      aspek: ['BAIK', 'PERLU PERBAIKAN', 'BAIK', 'BAIK', 'BAIK', 'BAIK', 'BAIK', 'BAIK', 'BAIK'],
      petugas: 'Petugas 1',
      keterangan: 'Lampu redup',
    },
    store
  );
  assert.equal(state.inspeksiMobil[0].hasilAkhir, 'PERLU TINDAK LANJUT');
  assert.equal(state.kendaraan.find((v) => v.noBody === 'KPM109')!.statusKendaraan, 'PERBAIKAN');

  const params18 = Array.from({ length: 18 }, (_, i) => (i < 16 ? 'YA' : 'TIDAK')) as ('YA' | 'TIDAK')[];
  state = addLocalInspeksiPengemudi(
    state,
    actor,
    {
      tanggal: '27/12/2026',
      idSupir: 'SPR-001',
      namaSupir: 'Ahmad Fauzi',
      parameter: params18,
      petugas: 'Petugas 1',
      keterangan: '',
    },
    store
  );
  assert.equal(state.inspeksiPengemudi[0].totalSkor, 16);
  assert.equal(state.inspeksiPengemudi[0].statusKelaikan, 'CATATAN RINGAN');

  const params31 = Array.from({ length: 31 }, (_, i) => (i < 28 ? 'YA' : 'TIDAK')) as ('YA' | 'TIDAK')[];
  state = addLocalEvaluasiPengemudi(
    state,
    actor,
    {
      tanggal: '27/12/2026',
      idSupir: 'SPR-001',
      namaSupir: 'Ahmad Fauzi',
      parameter: params31,
      evaluator: 'HRD',
      keterangan: '',
    },
    store
  );
  assert.equal(state.evaluasiPengemudi[0].persentase, 90);
  assert.equal(state.evaluasiPengemudi[0].kategori, 'SANGAT BAIK');
});

test('accident investigation, responsibility, and payment balance calculation', () => {
  const store = createMem();
  let state = buildSeededPortalData(actor);

  state = addLocalKecelakaan(
    state,
    actor,
    {
      tanggalKejadian: '27/12/2026',
      noBody: 'KPM110',
      namaSupir: 'Budi Santoso',
      lokasiKejadian: 'Tol Cikampek',
      kronologiKejadian: 'Serempetan ringan',
      jenisKecelakaan: 'Ringan',
      kerusakanKendaraan: 'Spion',
      kerusakanPihakKetiga: '-',
      estimasiBiaya: 2000000,
      statusInvestigasi: 'MENUNGGU INVESTIGASI',
      linkDokumentasi: '',
      keterangan: '',
    },
    store
  );
  assert.equal(state.kecelakaan[0].idKecelakaan, 'KCL-0001');

  state = addLocalInvestigasi(
    state,
    actor,
    {
      idKecelakaan: 'KCL-0001',
      tanggalInvestigasi: '27/12/2026',
      petugasInvestigasi: 'K3',
      faktaKejadian: 'Spion tersenggol',
      buktiPendukung: 'Foto',
      keteranganSupir: 'Mengaku',
      keteranganSaksi: '-',
      hasilInvestigasi: 'Kelalaian ringan',
      faktorPenyebab: 'Manusia',
      rekomendasi: 'Coaching',
      linkDokumen: '',
    },
    store
  );
  assert.equal(state.kecelakaan[0].statusInvestigasi, 'SELESAI INVESTIGASI');

  state = addLocalTanggungJawab(
    state,
    actor,
    {
      idKecelakaan: 'KCL-0001',
      idSupir: 'SPR-002',
      tanggalKeputusan: '27/12/2026',
      hasilPenetapan: 'Potong gaji',
      pihakBertanggungJawab: 'Supir',
      persentaseTanggungJawab: 50,
      nilaiTanggungJawab: 1000000,
      alasanPenetapan: 'Kesepakatan',
      statusKesepakatan: 'SEPAKAT',
      linkBeritaAcara: '',
      keterangan: '',
    },
    store
  );

  const pay1 = addLocalPembayaran(
    state,
    actor,
    {
      idTanggungJawab: 'TJ-0001',
      tanggalPembayaran: '27/12/2026',
      jumlahPembayaran: 400000,
      metodePembayaran: 'Transfer',
      buktiPembayaran: '',
      penerimaPembayaran: 'Kasir',
      keterangan: 'Cicilan 1',
    },
    store
  );
  assert.equal(pay1.sisaTanggungan, 600000);
});

test('backup restore and evidence URL/MIME validation', () => {
  const store = createMem();
  const base = buildSeededPortalData(actor);
  const res = restoreLocalBackup(
    base,
    actor,
    {
      MASTER_KENDARAAN: [
        ['KND-001', 'B 1234 KPM', 'KPM201', 'Toyota', 'HiAce', '2024', 'RANGKA1', 1000, 'AKTIF', '27/12/2026', 'MSN001', '10/05/2027', '15/06/2027', '20/07/2027'],
      ],
    },
    store
  );
  assert.equal(res.restoredTabs, 1);
  assert.equal(res.data.kendaraan.length, 1);
  assert.equal(res.data.kendaraan[0].noBody, 'KPM201');
  assert.equal(res.data.kendaraan[0].noMesin, 'MSN001');
  assert.equal(res.data.kendaraan[0].masaBerlakuStnk, '10/05/2027');
  assert.equal(res.data.kendaraan[0].masaBerlakuKir, '15/06/2027');
  assert.equal(res.data.kendaraan[0].masaBerlakuKp, '20/07/2027');

  assert.equal(isAllowedEvidenceMime('image/png'), true);
  assert.equal(isAllowedEvidenceMime('image/svg+xml'), false);
  assert.equal(validateSafeEvidenceUrl('https://example.com/foto.jpg'), true);
  assert.equal(validateSafeEvidenceUrl('javascript:alert(1)'), false);
});

test('edit and delete armada & supir (with birth date, hire date, SIM/KTP)', () => {
  const store = createMem();
  let state = buildSeededPortalData(actor);

  // Add & edit vehicle, verify linked repair noBody updates when renamed
  state = addLocalKendaraan(
    state,
    actor,
    {
      noPolisi: 'B 9001 KPM',
      noBody: 'KPM901',
      merk: 'Toyota',
      tipe: 'HiAce',
      tahun: '2025',
      noRangka: 'R901',
      noMesin: 'M901',
      masaBerlakuStnk: '01/08/2027',
      masaBerlakuKir: '02/08/2027',
      masaBerlakuKp: '03/08/2027',
      kmTerakhir: 1000,
      statusKendaraan: 'AKTIF',
    },
    store
  );
  const addedVeh = state.kendaraan.find((v) => v.noBody === 'KPM901')!;
  const repairRes = addLocalPerbaikan(
    state,
    actor,
    {
      tanggalMasuk: '27/12/2026',
      noBody: 'KPM901',
      kmKendaraan: 1200,
      jenisPerbaikan: 'Servis',
      keluhan: 'Cek rutin',
      kerusakan: '-',
      tindakan: 'Tune up',
      namaBengkel: 'Pool',
      biayaSparepart: 100000,
      biayaJasa: 50000,
      status: 'SELESAI',
      linkDokumentasi: '',
      keterangan: '',
    },
    store
  );
  state = updateLocalKendaraan(
    repairRes.data,
    actor,
    addedVeh.idKendaraan,
    {
      noPolisi: 'B 9002 KPM',
      noBody: 'KPM902',
      merk: 'Toyota',
      tipe: 'HiAce Premio',
      tahun: '2025',
      noRangka: 'R902',
      noMesin: 'M902',
      masaBerlakuStnk: '11/09/2027',
      masaBerlakuKir: '12/09/2027',
      masaBerlakuKp: '13/09/2027',
      kmTerakhir: 1500,
      statusKendaraan: 'AKTIF',
    },
    store
  );
  const editedVeh = state.kendaraan.find((v) => v.idKendaraan === addedVeh.idKendaraan)!;
  assert.equal(editedVeh.noBody, 'KPM902');
  assert.equal(editedVeh.noMesin, 'M902');
  assert.equal(editedVeh.masaBerlakuStnk, '11/09/2027');
  assert.equal(editedVeh.masaBerlakuKir, '12/09/2027');
  assert.equal(editedVeh.masaBerlakuKp, '13/09/2027');
  assert.equal(state.perbaikan.find((r) => r.idPerbaikan === repairRes.idPerbaikan)!.noBody, 'KPM902');

  const updatedVeh = state.kendaraan.find((v) => v.idKendaraan === addedVeh.idKendaraan)!;
  state = deleteLocalKendaraan(state, actor, updatedVeh, store);
  assert.equal(state.kendaraan.find((v) => v.idKendaraan === addedVeh.idKendaraan), undefined);

  // Add, edit, and delete driver with new fields
  state = addLocalSupir(
    state,
    actor,
    {
      namaSupir: 'Test Supir',
      noHp: '081200001111',
      noSim: 'SIM-999',
      jenisSim: 'B1 Umum',
      masaBerlakuSim: '31/12/2029',
      alamat: 'Bandung',
      statusSupir: 'AKTIF',
      tanggalLahir: '10/05/1992',
      mulaiBekerja: '01/02/2022',
      fotoSim: 'https://drive.google.com/file/d/sim',
      fotoKtp: 'https://drive.google.com/file/d/ktp',
      fotoProfil: 'data:image/jpeg;base64,profil1',
    },
    store
  );
  const addedDrv = state.supir.find((d) => d.namaSupir === 'Test Supir')!;
  assert.equal(addedDrv.tanggalLahir, '10/05/1992');
  assert.equal(addedDrv.mulaiBekerja, '01/02/2022');
  assert.equal(addedDrv.fotoSim, 'https://drive.google.com/file/d/sim');
  assert.equal(addedDrv.fotoKtp, 'https://drive.google.com/file/d/ktp');
  assert.equal(addedDrv.fotoProfil, 'data:image/jpeg;base64,profil1');

  state = updateLocalSupir(
    state,
    actor,
    addedDrv.idSupir,
    {
      namaSupir: 'Test Supir Updated',
      noHp: '081299998888',
      noSim: 'SIM-888',
      jenisSim: 'B2 Umum',
      masaBerlakuSim: '15/06/2030',
      alamat: 'Jakarta',
      statusSupir: 'AKTIF',
      tanggalLahir: '12/05/1992',
      mulaiBekerja: '01/03/2022',
      fotoSim: 'data:image/jpeg;base64,abc',
      fotoKtp: '',
      fotoProfil: 'data:image/jpeg;base64,profil2',
    },
    store
  );
  const updatedDrv = state.supir.find((d) => d.idSupir === addedDrv.idSupir)!;
  assert.equal(updatedDrv.namaSupir, 'Test Supir Updated');
  assert.equal(updatedDrv.fotoSim, 'data:image/jpeg;base64,abc');
  assert.equal(updatedDrv.fotoKtp, '');
  assert.equal(updatedDrv.fotoProfil, 'data:image/jpeg;base64,profil2');

  state = deleteLocalSupir(state, actor, updatedDrv, store);
  assert.equal(state.supir.find((d) => d.idSupir === addedDrv.idSupir), undefined);
});

