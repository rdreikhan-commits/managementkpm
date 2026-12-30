import {
  REQUIRED_13_SHEETS,
  ROLE_PRESETS,
  SHEET_NAMES,
  SPREADSHEET_NAME,
  buildInitialDriverRows,
  buildInitialVehicleRows,
} from '../constants/schema';
import type {
  AccidentRecord,
  DriverEvaluationRecord,
  DriverInspectionRecord,
  DriverRecord,
  InvestigationRecord,
  PaymentRecord,
  PortalData,
  PortalTabId,
  RepairRecord,
  ResponsibilityRecord,
  RoleName,
  UserAccessRecord,
  UserLogRecord,
  VehicleInspectionRecord,
  VehicleRecord,
} from '../types/portal';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  formatRupiah,
  generateNextId,
  parseNumericCell,
} from './sheetsApi';
import type { KeyValueStorage, StoredUserAccount } from './auth';

const LOCAL_DATA_KEY = 'kpm_portal_local_data_v1';

const memDataMap = new Map<string, string>();
const memFallback: KeyValueStorage = {
  getItem: (k) => memDataMap.get(k) ?? null,
  setItem: (k, v) => {
    memDataMap.set(k, v);
  },
  removeItem: (k) => {
    memDataMap.delete(k);
  },
};

function getStorage(): KeyValueStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore
  }
  return memFallback;
}

export function buildEmptyPortalData(actor?: { email: string; name: string }): PortalData {
  const nowDateTime = formatJakartaDateTime();
  return {
    spreadsheetTitle: `${SPREADSHEET_NAME} (Mode Lokal)`,
    existingSheets: [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES],
    missingSheets: [],
    kendaraan: [],
    supir: [],
    perbaikan: [],
    kecelakaan: [],
    investigasi: [],
    tanggungJawab: [],
    pembayaran: [],
    inspeksiMobil: [],
    inspeksiPengemudi: [],
    evaluasiPengemudi: [],
    userLog: actor
      ? [
          {
            rowIndex: 2,
            idLog: 'LOG-0001',
            tanggalAktivitas: nowDateTime,
            emailUser: actor.email,
            namaUser: actor.name,
            aktivitas: 'PORTAL SIAP',
            modul: 'SISTEM',
            idData: 'CLEAN-START',
            keterangan: 'Portal dimulai dalam kondisi bersih (siap input manual atau sinkron Google Sheets).',
          },
        ]
      : [],
    hakAkses: [],
    lastSyncedAt: nowDateTime,
  };
}

export function buildSeededPortalData(actor?: { email: string; name: string }): PortalData {
  const todayStr = formatJakartaDate();
  const nowDateTime = formatJakartaDateTime();

  const kendaraan: VehicleRecord[] = buildInitialVehicleRows(todayStr).map((row, idx) => ({
    rowIndex: idx + 2,
    idKendaraan: String(row[0]),
    noPolisi: String(row[1]),
    noBody: String(row[2]),
    merk: String(row[3]),
    tipe: String(row[4]),
    tahun: String(row[5]),
    noRangka: String(row[6]),
    kmTerakhir: Number(row[7]),
    statusKendaraan: String(row[8]),
    tanggalInput: String(row[9]),
    noMesin: String(row[10] || ''),
    masaBerlakuStnk: String(row[11] || ''),
    masaBerlakuKir: String(row[12] || ''),
    masaBerlakuKp: String(row[13] || ''),
  }));

  const supir: DriverRecord[] = buildInitialDriverRows(todayStr).map((row, idx) => ({
    rowIndex: idx + 2,
    idSupir: String(row[0]),
    namaSupir: String(row[1]),
    noHp: String(row[2]),
    noSim: String(row[3]),
    jenisSim: String(row[4]),
    masaBerlakuSim: String(row[5]),
    alamat: String(row[6]),
    statusSupir: String(row[7]),
    tanggalInput: String(row[8]),
    tanggalLahir: String(row[9] || ''),
    mulaiBekerja: String(row[10] || ''),
    fotoSim: String(row[11] || ''),
    fotoKtp: String(row[12] || ''),
    fotoProfil: String(row[13] || ''),
  }));

  const perbaikan: RepairRecord[] = [
    {
      rowIndex: 2,
      idPerbaikan: 'PRB-0001',
      tanggalMasuk: todayStr,
      noBody: 'KPM112',
      kmKendaraan: 59250,
      jenisPerbaikan: 'Rem & Kaki-Kaki',
      keluhan: 'Rem depan berbunyi saat pengereman mendadak',
      kerusakan: 'Kampas rem depan tipis dan piringan aus',
      tindakan: 'Penggantian kampas rem depan & bubut cakram',
      namaBengkel: 'Bengkel Utama KPM Trans',
      biayaSparepart: 1350000,
      biayaJasa: 450000,
      totalBiaya: 1800000,
      tanggalSelesai: '',
      status: 'PROSES',
      linkDokumentasi: '',
      keterangan: 'Menunggu uji jalan akhir',
    },
    {
      rowIndex: 3,
      idPerbaikan: 'PRB-0002',
      tanggalMasuk: todayStr,
      noBody: 'KPM114',
      kmKendaraan: 63550,
      jenisPerbaikan: 'AC & Kelistrikan',
      keluhan: 'AC kabin kurang dingin saat siang hari',
      kerusakan: 'Kompresor lemah dan filter kabin kotor',
      tindakan: 'Servis kompresor, isi freon R134a, ganti filter',
      namaBengkel: 'Bengkel Mitra AC Jakarta',
      biayaSparepart: 920000,
      biayaJasa: 380000,
      totalBiaya: 1300000,
      tanggalSelesai: '',
      status: 'PROSES',
      linkDokumentasi: '',
      keterangan: 'Estimasi selesai sore ini',
    },
    {
      rowIndex: 4,
      idPerbaikan: 'PRB-0003',
      tanggalMasuk: todayStr,
      noBody: 'KPM108',
      kmKendaraan: 50650,
      jenisPerbaikan: 'Servis Berkala',
      keluhan: 'Jadwal servis rutin 50.000 km',
      kerusakan: 'Oli mesin dan filter oli sudah jatuh tempo',
      tindakan: 'Ganti oli mesin full synthetic & filter oli',
      namaBengkel: 'Bengkel Utama KPM Trans',
      biayaSparepart: 680000,
      biayaJasa: 250000,
      totalBiaya: 930000,
      tanggalSelesai: todayStr,
      status: 'SELESAI',
      linkDokumentasi: '',
      keterangan: 'Unit kembali siap beroperasi',
    },
  ];

  const userLog: UserLogRecord[] = [
    {
      rowIndex: 2,
      idLog: 'LOG-0001',
      tanggalAktivitas: nowDateTime,
      emailUser: actor?.email || 'sistem@kpmtrans.local',
      namaUser: actor?.name || 'Sistem Portal',
      aktivitas: 'INISIALISASI DATABASE',
      modul: 'SISTEM',
      idData: 'LOCAL-INIT',
      keterangan: 'Database lokal siap digunakan (20 armada, 28 supir, 3 data perbaikan).',
    },
  ];

  return {
    spreadsheetTitle: `${SPREADSHEET_NAME} (Mode Lokal)`,
    existingSheets: [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES],
    missingSheets: [],
    kendaraan,
    supir,
    perbaikan,
    kecelakaan: [],
    investigasi: [],
    tanggungJawab: [],
    pembayaran: [],
    inspeksiMobil: [],
    inspeksiPengemudi: [],
    evaluasiPengemudi: [],
    userLog,
    hakAkses: [],
    lastSyncedAt: nowDateTime,
  };
}

export function mergeAccountsIntoPortalData(
  data: PortalData,
  accounts: StoredUserAccount[]
): PortalData {
  const hakAkses: UserAccessRecord[] = accounts.map((acc, idx) => ({
    rowIndex: idx + 2,
    email: acc.email,
    nama: acc.nama,
    role: ROLE_PRESETS[acc.role] ? acc.role : 'VIEWER',
    allowedTabs:
      Array.isArray(acc.allowedTabs) && acc.allowedTabs.length > 0
        ? acc.allowedTabs
        : ROLE_PRESETS[ROLE_PRESETS[acc.role] ? acc.role : 'VIEWER'].tabs,
    status: acc.status === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
    updatedAt: acc.updatedAt,
    hasPassword: Boolean(acc.passwordHash),
  }));
  return { ...data, hakAkses };
}

export function loadLocalPortalData(
  storage: KeyValueStorage = getStorage(),
  actor?: { email: string; name: string }
): PortalData {
  try {
    const raw = storage.getItem(LOCAL_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PortalData;
      if (parsed && Array.isArray(parsed.kendaraan) && Array.isArray(parsed.supir)) {
        return {
          ...parsed,
          existingSheets:
            Array.isArray(parsed.existingSheets) && parsed.existingSheets.length > 0
              ? parsed.existingSheets
              : [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES],
          missingSheets: Array.isArray(parsed.missingSheets) ? parsed.missingSheets : [],
          lastSyncedAt: parsed.lastSyncedAt || formatJakartaDateTime(),
        };
      }
    }
  } catch {
    // fall through to clean empty state
  }
  return buildEmptyPortalData(actor);
}

export function clearLocalPortalData(
  user: { email: string; name: string },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const nowDateTime = formatJakartaDateTime();
  const empty: PortalData = {
    spreadsheetTitle: `${SPREADSHEET_NAME} (Mode Lokal)`,
    existingSheets: [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES],
    missingSheets: [],
    kendaraan: [],
    supir: [],
    perbaikan: [],
    kecelakaan: [],
    investigasi: [],
    tanggungJawab: [],
    pembayaran: [],
    inspeksiMobil: [],
    inspeksiPengemudi: [],
    evaluasiPengemudi: [],
    userLog: [
      {
        rowIndex: 2,
        idLog: 'LOG-0001',
        tanggalAktivitas: nowDateTime,
        emailUser: user.email,
        namaUser: user.name,
        aktivitas: 'KOSONGKAN DATA',
        modul: 'SISTEM',
        idData: 'CLEAR-ALL',
        keterangan: 'Seluruh data operasional lokal dikosongkan untuk input manual / sinkronisasi ulang.',
      },
    ],
    hakAkses: [],
    lastSyncedAt: nowDateTime,
  };
  saveLocalPortalData(empty, storage);
  return empty;
}

export function saveLocalPortalData(data: PortalData, storage: KeyValueStorage = getStorage()): void {
  const stamped: PortalData = {
    ...data,
    lastSyncedAt: formatJakartaDateTime(),
  };
  storage.setItem(LOCAL_DATA_KEY, JSON.stringify(stamped));
}

function appendLog(
  data: PortalData,
  user: { email: string; name: string },
  aktivitas: string,
  modul: string,
  idData: string,
  keterangan: string
): UserLogRecord[] {
  const idLog = generateNextId(
    data.userLog.map((l) => l.idLog),
    'LOG',
    4
  );
  return [
    ...data.userLog,
    {
      rowIndex: data.userLog.length + 2,
      idLog,
      tanggalAktivitas: formatJakartaDateTime(),
      emailUser: user.email,
      namaUser: user.name,
      aktivitas,
      modul,
      idData,
      keterangan,
    },
  ];
}

export function initializeLocalDatabase(
  data: PortalData,
  user: { email: string; name: string },
  includeSeedData: boolean,
  storage: KeyValueStorage = getStorage()
): PortalData {
  const seeded = includeSeedData ? buildSeededPortalData(user) : data;
  const kendaraan = includeSeedData && data.kendaraan.length === 0 ? seeded.kendaraan : data.kendaraan;
  const supir = includeSeedData && data.supir.length === 0 ? seeded.supir : data.supir;
  const perbaikan = includeSeedData && data.perbaikan.length === 0 ? seeded.perbaikan : data.perbaikan;
  const next: PortalData = {
    ...data,
    existingSheets: [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES],
    missingSheets: [],
    kendaraan,
    supir,
    perbaikan,
    userLog: appendLog(
      data,
      user,
      'INISIALISASI DATABASE',
      'SISTEM',
      'LOCAL-13',
      `Database lokal diperbarui (Seed: ${includeSeedData ? 'Ya' : 'Tidak'})`
    ),
    lastSyncedAt: formatJakartaDateTime(),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalPerbaikan(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    tanggalMasuk: string;
    noBody: string;
    kmKendaraan: number;
    jenisPerbaikan: string;
    keluhan: string;
    kerusakan: string;
    tindakan: string;
    namaBengkel: string;
    biayaSparepart: number;
    biayaJasa: number;
    status: 'PROSES' | 'SELESAI';
    linkDokumentasi: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): { data: PortalData; idPerbaikan: string } {
  const idPerbaikan = generateNextId(
    data.perbaikan.map((r) => r.idPerbaikan),
    'PRB',
    4
  );
  const totalBiaya = payload.biayaSparepart + payload.biayaJasa;
  const record: RepairRecord = {
    rowIndex: data.perbaikan.length + 2,
    idPerbaikan,
    tanggalMasuk: payload.tanggalMasuk || formatJakartaDate(),
    noBody: payload.noBody,
    kmKendaraan: payload.kmKendaraan,
    jenisPerbaikan: payload.jenisPerbaikan,
    keluhan: payload.keluhan,
    kerusakan: payload.kerusakan,
    tindakan: payload.tindakan,
    namaBengkel: payload.namaBengkel,
    biayaSparepart: payload.biayaSparepart,
    biayaJasa: payload.biayaJasa,
    totalBiaya,
    tanggalSelesai: payload.status === 'SELESAI' ? formatJakartaDate() : '',
    status: payload.status,
    linkDokumentasi: payload.linkDokumentasi,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };

  const kendaraan = data.kendaraan.map((v) => {
    if (v.noBody.toUpperCase() !== payload.noBody.toUpperCase()) return v;
    return {
      ...v,
      kmTerakhir: Math.max(v.kmTerakhir, payload.kmKendaraan),
      statusKendaraan: payload.status === 'PROSES' ? 'PERBAIKAN' : v.statusKendaraan,
    };
  });

  const next: PortalData = {
    ...data,
    perbaikan: [...data.perbaikan, record],
    kendaraan,
    userLog: appendLog(
      data,
      user,
      'TAMBAH PERBAIKAN',
      'DATA_PERBAIKAN',
      idPerbaikan,
      `Unit ${payload.noBody} (${payload.jenisPerbaikan}) - Status: ${payload.status}`
    ),
  };
  saveLocalPortalData(next, storage);
  return { data: next, idPerbaikan };
}

export function completeLocalPerbaikan(
  data: PortalData,
  user: { email: string; name: string },
  repair: RepairRecord,
  storage: KeyValueStorage = getStorage()
): PortalData {
  const today = formatJakartaDate();
  const perbaikan = data.perbaikan.map((r) =>
    r.idPerbaikan === repair.idPerbaikan ? { ...r, status: 'SELESAI', tanggalSelesai: today } : r
  );
  const kendaraan = data.kendaraan.map((v) =>
    v.noBody.toUpperCase() === repair.noBody.toUpperCase() ? { ...v, statusKendaraan: 'AKTIF' } : v
  );
  const next: PortalData = {
    ...data,
    perbaikan,
    kendaraan,
    userLog: appendLog(
      data,
      user,
      'SELESAIKAN PERBAIKAN',
      'DATA_PERBAIKAN',
      repair.idPerbaikan,
      `Perbaikan unit ${repair.noBody} selesai; status armada kembali AKTIF`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalKendaraan(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    noPolisi: string;
    noBody: string;
    merk: string;
    tipe: string;
    tahun: string;
    noRangka: string;
    kmTerakhir: number;
    statusKendaraan: 'AKTIF' | 'PERBAIKAN';
    noMesin?: string;
    masaBerlakuStnk?: string;
    masaBerlakuKir?: string;
    masaBerlakuKp?: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idKendaraan = generateNextId(
    data.kendaraan.map((v) => v.idKendaraan),
    'KND',
    3
  );
  const record: VehicleRecord = {
    rowIndex: data.kendaraan.length + 2,
    idKendaraan,
    noPolisi: payload.noPolisi.toUpperCase(),
    noBody: payload.noBody.toUpperCase(),
    merk: payload.merk,
    tipe: payload.tipe,
    tahun: payload.tahun,
    noRangka: payload.noRangka,
    kmTerakhir: payload.kmTerakhir,
    statusKendaraan: payload.statusKendaraan,
    tanggalInput: formatJakartaDate(),
    noMesin: (payload.noMesin || '').trim(),
    masaBerlakuStnk: (payload.masaBerlakuStnk || '').trim(),
    masaBerlakuKir: (payload.masaBerlakuKir || '').trim(),
    masaBerlakuKp: (payload.masaBerlakuKp || '').trim(),
  };
  const next: PortalData = {
    ...data,
    kendaraan: [...data.kendaraan, record],
    userLog: appendLog(
      data,
      user,
      'TAMBAH ARMADA',
      'MASTER_KENDARAAN',
      idKendaraan,
      `Unit ${record.noBody} (${record.noPolisi})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function updateLocalVehicleStatus(
  data: PortalData,
  user: { email: string; name: string },
  vehicle: VehicleRecord,
  newStatus: 'AKTIF' | 'PERBAIKAN',
  storage: KeyValueStorage = getStorage()
): PortalData {
  const kendaraan = data.kendaraan.map((v) =>
    v.idKendaraan === vehicle.idKendaraan ? { ...v, statusKendaraan: newStatus } : v
  );
  const next: PortalData = {
    ...data,
    kendaraan,
    userLog: appendLog(
      data,
      user,
      'UBAH STATUS ARMADA',
      'MASTER_KENDARAAN',
      vehicle.idKendaraan,
      `Status ${vehicle.noBody} diubah menjadi ${newStatus}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function updateLocalKendaraan(
  data: PortalData,
  user: { email: string; name: string },
  idKendaraan: string,
  payload: {
    noPolisi: string;
    noBody: string;
    merk: string;
    tipe: string;
    tahun: string;
    noRangka: string;
    kmTerakhir: number;
    statusKendaraan: 'AKTIF' | 'PERBAIKAN';
    noMesin?: string;
    masaBerlakuStnk?: string;
    masaBerlakuKir?: string;
    masaBerlakuKp?: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const prev = data.kendaraan.find((v) => v.idKendaraan === idKendaraan);
  const oldBody = prev?.noBody?.toUpperCase();
  const nextBody = payload.noBody.trim().toUpperCase();
  const kendaraan = data.kendaraan.map((v) => {
    if (v.idKendaraan !== idKendaraan) return v;
    return {
      ...v,
      noPolisi: payload.noPolisi.trim().toUpperCase(),
      noBody: nextBody,
      merk: payload.merk.trim(),
      tipe: payload.tipe.trim(),
      tahun: payload.tahun.trim(),
      noRangka: payload.noRangka.trim(),
      kmTerakhir: payload.kmTerakhir,
      statusKendaraan: payload.statusKendaraan,
      noMesin: (payload.noMesin ?? v.noMesin ?? '').trim(),
      masaBerlakuStnk: (payload.masaBerlakuStnk ?? v.masaBerlakuStnk ?? '').trim(),
      masaBerlakuKir: (payload.masaBerlakuKir ?? v.masaBerlakuKir ?? '').trim(),
      masaBerlakuKp: (payload.masaBerlakuKp ?? v.masaBerlakuKp ?? '').trim(),
    };
  });
  // Keep linked repair/inspection body numbers aligned if renamed
  const perbaikan =
    oldBody && oldBody !== nextBody
      ? data.perbaikan.map((r) =>
          r.noBody.toUpperCase() === oldBody ? { ...r, noBody: nextBody } : r
        )
      : data.perbaikan;
  const next: PortalData = {
    ...data,
    kendaraan,
    perbaikan,
    userLog: appendLog(
      data,
      user,
      'EDIT ARMADA',
      'MASTER_KENDARAAN',
      idKendaraan,
      `Perbarui data unit ${nextBody} (${payload.noPolisi.trim().toUpperCase()})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function deleteLocalKendaraan(
  data: PortalData,
  user: { email: string; name: string },
  vehicle: VehicleRecord,
  storage: KeyValueStorage = getStorage()
): PortalData {
  const kendaraan = data.kendaraan.filter((v) => v.idKendaraan !== vehicle.idKendaraan);
  const next: PortalData = {
    ...data,
    kendaraan,
    userLog: appendLog(
      data,
      user,
      'HAPUS ARMADA',
      'MASTER_KENDARAAN',
      vehicle.idKendaraan,
      `Hapus unit ${vehicle.noBody} (${vehicle.noPolisi})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalSupir(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    namaSupir: string;
    noHp: string;
    noSim: string;
    jenisSim: string;
    masaBerlakuSim: string;
    alamat: string;
    statusSupir: 'AKTIF' | 'NONAKTIF';
    tanggalLahir?: string;
    mulaiBekerja?: string;
    fotoSim?: string;
    fotoKtp?: string;
    fotoProfil?: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idSupir = generateNextId(
    data.supir.map((s) => s.idSupir),
    'SPR',
    3
  );
  const record: DriverRecord = {
    rowIndex: data.supir.length + 2,
    idSupir,
    namaSupir: payload.namaSupir.trim(),
    noHp: payload.noHp.trim(),
    noSim: payload.noSim.trim(),
    jenisSim: payload.jenisSim,
    masaBerlakuSim: payload.masaBerlakuSim,
    alamat: payload.alamat.trim(),
    statusSupir: payload.statusSupir,
    tanggalInput: formatJakartaDate(),
    tanggalLahir: payload.tanggalLahir || '',
    mulaiBekerja: payload.mulaiBekerja || '',
    fotoSim: payload.fotoSim || '',
    fotoKtp: payload.fotoKtp || '',
    fotoProfil: payload.fotoProfil || '',
  };
  const next: PortalData = {
    ...data,
    supir: [...data.supir, record],
    userLog: appendLog(
      data,
      user,
      'TAMBAH SUPIR',
      'MASTER_SUPIR',
      idSupir,
      `Supir ${record.namaSupir} (${record.jenisSim})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function updateLocalSupir(
  data: PortalData,
  user: { email: string; name: string },
  idSupir: string,
  payload: {
    namaSupir: string;
    noHp: string;
    noSim: string;
    jenisSim: string;
    masaBerlakuSim: string;
    alamat: string;
    statusSupir: 'AKTIF' | 'NONAKTIF';
    tanggalLahir?: string;
    mulaiBekerja?: string;
    fotoSim?: string;
    fotoKtp?: string;
    fotoProfil?: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const supir = data.supir.map((s) => {
    if (s.idSupir !== idSupir) return s;
    return {
      ...s,
      namaSupir: payload.namaSupir.trim(),
      noHp: payload.noHp.trim(),
      noSim: payload.noSim.trim(),
      jenisSim: payload.jenisSim,
      masaBerlakuSim: payload.masaBerlakuSim,
      alamat: payload.alamat.trim(),
      statusSupir: payload.statusSupir,
      tanggalLahir: payload.tanggalLahir ?? s.tanggalLahir ?? '',
      mulaiBekerja: payload.mulaiBekerja ?? s.mulaiBekerja ?? '',
      fotoSim: payload.fotoSim !== undefined ? payload.fotoSim : s.fotoSim ?? '',
      fotoKtp: payload.fotoKtp !== undefined ? payload.fotoKtp : s.fotoKtp ?? '',
      fotoProfil: payload.fotoProfil !== undefined ? payload.fotoProfil : s.fotoProfil ?? '',
    };
  });
  const next: PortalData = {
    ...data,
    supir,
    userLog: appendLog(
      data,
      user,
      'EDIT SUPIR',
      'MASTER_SUPIR',
      idSupir,
      `Perbarui data supir ${payload.namaSupir.trim()}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function deleteLocalSupir(
  data: PortalData,
  user: { email: string; name: string },
  driver: DriverRecord,
  storage: KeyValueStorage = getStorage()
): PortalData {
  const supir = data.supir.filter((s) => s.idSupir !== driver.idSupir);
  const next: PortalData = {
    ...data,
    supir,
    userLog: appendLog(
      data,
      user,
      'HAPUS SUPIR',
      'MASTER_SUPIR',
      driver.idSupir,
      `Hapus data supir ${driver.namaSupir}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function updateLocalSupirStatus(
  data: PortalData,
  user: { email: string; name: string },
  driver: DriverRecord,
  newStatus: 'AKTIF' | 'NONAKTIF',
  storage: KeyValueStorage = getStorage()
): PortalData {
  const supir = data.supir.map((s) =>
    s.idSupir === driver.idSupir ? { ...s, statusSupir: newStatus } : s
  );
  const next: PortalData = {
    ...data,
    supir,
    userLog: appendLog(
      data,
      user,
      'UBAH STATUS SUPIR',
      'MASTER_SUPIR',
      driver.idSupir,
      `Status ${driver.namaSupir} diubah menjadi ${newStatus}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalInspeksiMobil(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    tanggal: string;
    mingguKe: string;
    noBody: string;
    kmKendaraan: number;
    aspek: ('BAIK' | 'PERLU PERBAIKAN')[];
    petugas: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idInspeksi = generateNextId(
    data.inspeksiMobil.map((i) => i.idInspeksi),
    'INM',
    4
  );
  const matched = data.kendaraan.find((v) => v.noBody.toUpperCase() === payload.noBody.toUpperCase());
  const hasIssue = payload.aspek.some((a) => a === 'PERLU PERBAIKAN');
  const hasilAkhir = hasIssue ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL';

  const record: VehicleInspectionRecord = {
    rowIndex: data.inspeksiMobil.length + 2,
    idInspeksi,
    tanggal: payload.tanggal || formatJakartaDate(),
    mingguKe: payload.mingguKe,
    noBody: payload.noBody,
    noPolisi: matched?.noPolisi || '-',
    kmKendaraan: payload.kmKendaraan,
    aspek: [...payload.aspek],
    hasilAkhir,
    petugas: payload.petugas || user.name,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };

  const kendaraan = data.kendaraan.map((v) => {
    if (v.noBody.toUpperCase() !== payload.noBody.toUpperCase()) return v;
    return {
      ...v,
      kmTerakhir: Math.max(v.kmTerakhir, payload.kmKendaraan),
      statusKendaraan: hasIssue ? 'PERBAIKAN' : v.statusKendaraan,
    };
  });

  const next: PortalData = {
    ...data,
    inspeksiMobil: [...data.inspeksiMobil, record],
    kendaraan,
    userLog: appendLog(
      data,
      user,
      'INSPEKSI MOBIL',
      'INSPEKSI_MOBIL',
      idInspeksi,
      `Unit ${payload.noBody} (${payload.mingguKe}) - Hasil: ${hasilAkhir}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalInspeksiPengemudi(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    petugas: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idInspeksi = generateNextId(
    data.inspeksiPengemudi.map((i) => i.idInspeksi),
    'INP',
    4
  );
  const totalSkor = payload.parameter.filter((p) => p === 'YA').length;
  const statusKelaikan =
    totalSkor === 18 ? 'SIAP OPERASIONAL' : totalSkor >= 15 ? 'CATATAN RINGAN' : 'PERLU PEMERIKSAAN';
  const record: DriverInspectionRecord = {
    rowIndex: data.inspeksiPengemudi.length + 2,
    idInspeksi,
    tanggal: payload.tanggal || formatJakartaDate(),
    idSupir: payload.idSupir,
    namaSupir: payload.namaSupir,
    parameter: [...payload.parameter],
    totalSkor,
    statusKelaikan,
    petugas: payload.petugas || user.name,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const next: PortalData = {
    ...data,
    inspeksiPengemudi: [...data.inspeksiPengemudi, record],
    userLog: appendLog(
      data,
      user,
      'INSPEKSI PENGEMUDI',
      'INSPEKSI_PENGEMUDI',
      idInspeksi,
      `${payload.namaSupir} - Skor ${totalSkor}/18 (${statusKelaikan})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalEvaluasiPengemudi(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    evaluator: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idEvaluasi = generateNextId(
    data.evaluasiPengemudi.map((e) => e.idEvaluasi),
    'EVP',
    4
  );
  const totalSkor = payload.parameter.filter((p) => p === 'YA').length;
  const persentase = Math.round((totalSkor / 31) * 100);
  const kategori = persentase >= 90 ? 'SANGAT BAIK' : persentase >= 75 ? 'BAIK' : 'PERLU PEMBINAAN';

  const record: DriverEvaluationRecord = {
    rowIndex: data.evaluasiPengemudi.length + 2,
    idEvaluasi,
    tanggal: payload.tanggal || formatJakartaDate(),
    idSupir: payload.idSupir,
    namaSupir: payload.namaSupir,
    parameter: [...payload.parameter],
    totalSkor,
    persentase,
    kategori,
    evaluator: payload.evaluator || user.name,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const next: PortalData = {
    ...data,
    evaluasiPengemudi: [...data.evaluasiPengemudi, record],
    userLog: appendLog(
      data,
      user,
      'EVALUASI PENGEMUDI',
      'EVALUASI_PENGEMUDI',
      idEvaluasi,
      `${payload.namaSupir} - Skor ${totalSkor}/31 (${persentase}% - ${kategori})`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalKecelakaan(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    tanggalKejadian: string;
    noBody: string;
    namaSupir: string;
    lokasiKejadian: string;
    kronologiKejadian: string;
    jenisKecelakaan: string;
    kerusakanKendaraan: string;
    kerusakanPihakKetiga: string;
    estimasiBiaya: number;
    statusInvestigasi: string;
    linkDokumentasi: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idKecelakaan = generateNextId(
    data.kecelakaan.map((k) => k.idKecelakaan),
    'KCL',
    4
  );
  const record: AccidentRecord = {
    rowIndex: data.kecelakaan.length + 2,
    idKecelakaan,
    tanggalKejadian: payload.tanggalKejadian || formatJakartaDate(),
    noBody: payload.noBody,
    namaSupir: payload.namaSupir,
    lokasiKejadian: payload.lokasiKejadian,
    kronologiKejadian: payload.kronologiKejadian,
    jenisKecelakaan: payload.jenisKecelakaan,
    kerusakanKendaraan: payload.kerusakanKendaraan,
    kerusakanPihakKetiga: payload.kerusakanPihakKetiga,
    estimasiBiaya: payload.estimasiBiaya,
    statusInvestigasi: payload.statusInvestigasi || 'MENUNGGU INVESTIGASI',
    linkDokumentasi: payload.linkDokumentasi,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const next: PortalData = {
    ...data,
    kecelakaan: [...data.kecelakaan, record],
    userLog: appendLog(
      data,
      user,
      'LAPOR KECELAKAAN',
      'DATA_KECELAKAAN',
      idKecelakaan,
      `Unit ${payload.noBody}, Supir ${payload.namaSupir} di ${payload.lokasiKejadian}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalInvestigasi(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    idKecelakaan: string;
    tanggalInvestigasi: string;
    petugasInvestigasi: string;
    faktaKejadian: string;
    buktiPendukung: string;
    keteranganSupir: string;
    keteranganSaksi: string;
    hasilInvestigasi: string;
    faktorPenyebab: string;
    rekomendasi: string;
    linkDokumen: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idInvestigasi = generateNextId(
    data.investigasi.map((i) => i.idInvestigasi),
    'INV',
    4
  );
  const record: InvestigationRecord = {
    rowIndex: data.investigasi.length + 2,
    idInvestigasi,
    idKecelakaan: payload.idKecelakaan,
    tanggalInvestigasi: payload.tanggalInvestigasi || formatJakartaDate(),
    petugasInvestigasi: payload.petugasInvestigasi || user.name,
    faktaKejadian: payload.faktaKejadian,
    buktiPendukung: payload.buktiPendukung,
    keteranganSupir: payload.keteranganSupir,
    keteranganSaksi: payload.keteranganSaksi,
    hasilInvestigasi: payload.hasilInvestigasi,
    faktorPenyebab: payload.faktorPenyebab,
    rekomendasi: payload.rekomendasi,
    linkDokumen: payload.linkDokumen,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const kecelakaan = data.kecelakaan.map((k) =>
    k.idKecelakaan === payload.idKecelakaan ? { ...k, statusInvestigasi: 'SELESAI INVESTIGASI' } : k
  );
  const next: PortalData = {
    ...data,
    investigasi: [...data.investigasi, record],
    kecelakaan,
    userLog: appendLog(
      data,
      user,
      'TAMBAH INVESTIGASI',
      'INVESTIGASI',
      idInvestigasi,
      `Investigasi untuk ${payload.idKecelakaan} oleh ${record.petugasInvestigasi}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalTanggungJawab(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    idKecelakaan: string;
    idSupir: string;
    tanggalKeputusan: string;
    hasilPenetapan: string;
    pihakBertanggungJawab: string;
    persentaseTanggungJawab: number;
    nilaiTanggungJawab: number;
    alasanPenetapan: string;
    statusKesepakatan: string;
    linkBeritaAcara: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): PortalData {
  const idTanggungJawab = generateNextId(
    data.tanggungJawab.map((t) => t.idTanggungJawab),
    'TJ',
    4
  );
  const record: ResponsibilityRecord = {
    rowIndex: data.tanggungJawab.length + 2,
    idTanggungJawab,
    idKecelakaan: payload.idKecelakaan,
    idSupir: payload.idSupir,
    tanggalKeputusan: payload.tanggalKeputusan || formatJakartaDate(),
    hasilPenetapan: payload.hasilPenetapan,
    pihakBertanggungJawab: payload.pihakBertanggungJawab,
    persentaseTanggungJawab: payload.persentaseTanggungJawab,
    nilaiTanggungJawab: payload.nilaiTanggungJawab,
    alasanPenetapan: payload.alasanPenetapan,
    statusKesepakatan: payload.statusKesepakatan,
    linkBeritaAcara: payload.linkBeritaAcara,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const next: PortalData = {
    ...data,
    tanggungJawab: [...data.tanggungJawab, record],
    userLog: appendLog(
      data,
      user,
      'TETAPKAN TANGGUNG JAWAB',
      'TANGGUNG_JAWAB',
      idTanggungJawab,
      `${payload.idKecelakaan} - Nilai ${formatRupiah(payload.nilaiTanggungJawab)}`
    ),
  };
  saveLocalPortalData(next, storage);
  return next;
}

export function addLocalPembayaran(
  data: PortalData,
  user: { email: string; name: string },
  payload: {
    idTanggungJawab: string;
    tanggalPembayaran: string;
    jumlahPembayaran: number;
    metodePembayaran: string;
    buktiPembayaran: string;
    penerimaPembayaran: string;
    keterangan: string;
  },
  storage: KeyValueStorage = getStorage()
): { data: PortalData; idPembayaran: string; sisaTanggungan: number } {
  const idPembayaran = generateNextId(
    data.pembayaran.map((p) => p.idPembayaran),
    'BYR',
    4
  );
  const tj = data.tanggungJawab.find((t) => t.idTanggungJawab === payload.idTanggungJawab);
  const totalTanggungan = tj ? tj.nilaiTanggungJawab : 0;
  const previousPaid = data.pembayaran
    .filter((p) => p.idTanggungJawab === payload.idTanggungJawab)
    .reduce((sum, p) => sum + p.jumlahPembayaran, 0);
  const sisaTanggungan = Math.max(0, totalTanggungan - (previousPaid + payload.jumlahPembayaran));

  const record: PaymentRecord = {
    rowIndex: data.pembayaran.length + 2,
    idPembayaran,
    idTanggungJawab: payload.idTanggungJawab,
    tanggalPembayaran: payload.tanggalPembayaran || formatJakartaDate(),
    jumlahPembayaran: payload.jumlahPembayaran,
    metodePembayaran: payload.metodePembayaran,
    buktiPembayaran: payload.buktiPembayaran,
    penerimaPembayaran: payload.penerimaPembayaran,
    sisaTanggungan,
    keterangan: payload.keterangan,
    createdByEmail: user.email,
    createdByName: user.name,
  };
  const next: PortalData = {
    ...data,
    pembayaran: [...data.pembayaran, record],
    userLog: appendLog(
      data,
      user,
      'CATAT PEMBAYARAN TJ',
      'PEMBAYARAN',
      idPembayaran,
      `${payload.idTanggungJawab} bayar ${formatRupiah(payload.jumlahPembayaran)}, sisa ${formatRupiah(sisaTanggungan)}`
    ),
  };
  saveLocalPortalData(next, storage);
  return { data: next, idPembayaran, sisaTanggungan };
}

export function restoreLocalBackup(
  data: PortalData,
  user: { email: string; name: string },
  tabsPayload: Record<string, (string | number)[][]>,
  storage: KeyValueStorage = getStorage()
): { data: PortalData; restoredTabs: number } {
  let restoredTabs = 0;
  const next: PortalData = { ...data };

  if (Array.isArray(tabsPayload[SHEET_NAMES.MASTER_KENDARAAN])) {
    next.kendaraan = tabsPayload[SHEET_NAMES.MASTER_KENDARAAN].map((row, i) => ({
      rowIndex: i + 2,
      idKendaraan: String(row[0] || ''),
      noPolisi: String(row[1] || ''),
      noBody: String(row[2] || ''),
      merk: String(row[3] || ''),
      tipe: String(row[4] || ''),
      tahun: String(row[5] || ''),
      noRangka: String(row[6] || ''),
      kmTerakhir: parseNumericCell(row[7]),
      statusKendaraan: String(row[8] || 'AKTIF').toUpperCase(),
      tanggalInput: String(row[9] || ''),
      noMesin: String(row[10] || ''),
      masaBerlakuStnk: String(row[11] || ''),
      masaBerlakuKir: String(row[12] || ''),
      masaBerlakuKp: String(row[13] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.MASTER_SUPIR])) {
    next.supir = tabsPayload[SHEET_NAMES.MASTER_SUPIR].map((row, i) => ({
      rowIndex: i + 2,
      idSupir: String(row[0] || ''),
      namaSupir: String(row[1] || ''),
      noHp: String(row[2] || ''),
      noSim: String(row[3] || ''),
      jenisSim: String(row[4] || ''),
      masaBerlakuSim: String(row[5] || ''),
      alamat: String(row[6] || ''),
      statusSupir: String(row[7] || 'AKTIF').toUpperCase(),
      tanggalInput: String(row[8] || ''),
      tanggalLahir: String(row[9] || ''),
      mulaiBekerja: String(row[10] || ''),
      fotoSim: String(row[11] || ''),
      fotoKtp: String(row[12] || ''),
      fotoProfil: String(row[13] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.DATA_PERBAIKAN])) {
    next.perbaikan = tabsPayload[SHEET_NAMES.DATA_PERBAIKAN].map((row, i) => {
      const sp = parseNumericCell(row[9]);
      const jasa = parseNumericCell(row[10]);
      return {
        rowIndex: i + 2,
        idPerbaikan: String(row[0] || ''),
        tanggalMasuk: String(row[1] || ''),
        noBody: String(row[2] || ''),
        kmKendaraan: parseNumericCell(row[3]),
        jenisPerbaikan: String(row[4] || ''),
        keluhan: String(row[5] || ''),
        kerusakan: String(row[6] || ''),
        tindakan: String(row[7] || ''),
        namaBengkel: String(row[8] || ''),
        biayaSparepart: sp,
        biayaJasa: jasa,
        totalBiaya: row[11] !== undefined && String(row[11]).trim() !== '' ? parseNumericCell(row[11]) : sp + jasa,
        tanggalSelesai: String(row[12] || ''),
        status: String(row[13] || 'PROSES').toUpperCase(),
        linkDokumentasi: String(row[14] || ''),
        keterangan: String(row[15] || ''),
      };
    });
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.DATA_KECELAKAAN])) {
    next.kecelakaan = tabsPayload[SHEET_NAMES.DATA_KECELAKAAN].map((row, i) => ({
      rowIndex: i + 2,
      idKecelakaan: String(row[0] || ''),
      tanggalKejadian: String(row[1] || ''),
      noBody: String(row[2] || ''),
      namaSupir: String(row[3] || ''),
      lokasiKejadian: String(row[4] || ''),
      kronologiKejadian: String(row[5] || ''),
      jenisKecelakaan: String(row[6] || ''),
      kerusakanKendaraan: String(row[7] || ''),
      kerusakanPihakKetiga: String(row[8] || ''),
      estimasiBiaya: parseNumericCell(row[9]),
      statusInvestigasi: String(row[10] || 'PROSES'),
      linkDokumentasi: String(row[11] || ''),
      keterangan: String(row[12] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.INVESTIGASI])) {
    next.investigasi = tabsPayload[SHEET_NAMES.INVESTIGASI].map((row, i) => ({
      rowIndex: i + 2,
      idInvestigasi: String(row[0] || ''),
      idKecelakaan: String(row[1] || ''),
      tanggalInvestigasi: String(row[2] || ''),
      petugasInvestigasi: String(row[3] || ''),
      faktaKejadian: String(row[4] || ''),
      buktiPendukung: String(row[5] || ''),
      keteranganSupir: String(row[6] || ''),
      keteranganSaksi: String(row[7] || ''),
      hasilInvestigasi: String(row[8] || ''),
      faktorPenyebab: String(row[9] || ''),
      rekomendasi: String(row[10] || ''),
      linkDokumen: String(row[11] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.TANGGUNG_JAWAB])) {
    next.tanggungJawab = tabsPayload[SHEET_NAMES.TANGGUNG_JAWAB].map((row, i) => ({
      rowIndex: i + 2,
      idTanggungJawab: String(row[0] || ''),
      idKecelakaan: String(row[1] || ''),
      idSupir: String(row[2] || ''),
      tanggalKeputusan: String(row[3] || ''),
      hasilPenetapan: String(row[4] || ''),
      pihakBertanggungJawab: String(row[5] || ''),
      persentaseTanggungJawab: parseNumericCell(row[6]),
      nilaiTanggungJawab: parseNumericCell(row[7]),
      alasanPenetapan: String(row[8] || ''),
      statusKesepakatan: String(row[9] || ''),
      linkBeritaAcara: String(row[10] || ''),
      keterangan: String(row[11] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.PEMBAYARAN])) {
    next.pembayaran = tabsPayload[SHEET_NAMES.PEMBAYARAN].map((row, i) => ({
      rowIndex: i + 2,
      idPembayaran: String(row[0] || ''),
      idTanggungJawab: String(row[1] || ''),
      tanggalPembayaran: String(row[2] || ''),
      jumlahPembayaran: parseNumericCell(row[3]),
      metodePembayaran: String(row[4] || ''),
      buktiPembayaran: String(row[5] || ''),
      penerimaPembayaran: String(row[6] || ''),
      sisaTanggungan: parseNumericCell(row[7]),
      keterangan: String(row[8] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.INSPEKSI_MOBIL])) {
    next.inspeksiMobil = tabsPayload[SHEET_NAMES.INSPEKSI_MOBIL].map((row, i) => ({
      rowIndex: i + 2,
      idInspeksi: String(row[0] || ''),
      tanggal: String(row[1] || ''),
      mingguKe: String(row[2] || ''),
      noBody: String(row[3] || ''),
      noPolisi: String(row[4] || ''),
      kmKendaraan: parseNumericCell(row[5]),
      aspek: Array.from({ length: 9 }, (_, idx) => String(row[6 + idx] || 'BAIK')),
      hasilAkhir: String(row[15] || 'LAIK OPERASIONAL'),
      petugas: String(row[16] || ''),
      keterangan: String(row[17] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.INSPEKSI_PENGEMUDI])) {
    next.inspeksiPengemudi = tabsPayload[SHEET_NAMES.INSPEKSI_PENGEMUDI].map((row, i) => ({
      rowIndex: i + 2,
      idInspeksi: String(row[0] || ''),
      tanggal: String(row[1] || ''),
      idSupir: String(row[2] || ''),
      namaSupir: String(row[3] || ''),
      parameter: Array.from({ length: 18 }, (_, idx) => String(row[4 + idx] || 'YA')),
      totalSkor: parseNumericCell(row[22]),
      statusKelaikan: String(row[23] || ''),
      petugas: String(row[24] || ''),
      keterangan: String(row[25] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.EVALUASI_PENGEMUDI])) {
    next.evaluasiPengemudi = tabsPayload[SHEET_NAMES.EVALUASI_PENGEMUDI].map((row, i) => ({
      rowIndex: i + 2,
      idEvaluasi: String(row[0] || ''),
      tanggal: String(row[1] || ''),
      idSupir: String(row[2] || ''),
      namaSupir: String(row[3] || ''),
      parameter: Array.from({ length: 31 }, (_, idx) => String(row[4 + idx] || 'YA')),
      totalSkor: parseNumericCell(row[35]),
      persentase: parseNumericCell(row[36]),
      kategori: String(row[37] || ''),
      evaluator: String(row[38] || ''),
      keterangan: String(row[39] || ''),
    }));
    restoredTabs++;
  }

  if (Array.isArray(tabsPayload[SHEET_NAMES.HAK_AKSES])) {
    next.hakAkses = tabsPayload[SHEET_NAMES.HAK_AKSES].map((row, i) => {
      const roleVal = String(row[2] || 'VIEWER').trim().toUpperCase() as RoleName;
      const validRole: RoleName = ROLE_PRESETS[roleVal] ? roleVal : 'VIEWER';
      const rawTabs = String(row[3] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean) as PortalTabId[];
      return {
        rowIndex: i + 2,
        email: String(row[0] || '').trim(),
        nama: String(row[1] || '').trim(),
        role: validRole,
        allowedTabs: rawTabs.length > 0 ? rawTabs : ROLE_PRESETS[validRole].tabs,
        status: String(row[4] || 'AKTIF').toUpperCase() === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
        updatedAt: String(row[5] || ''),
      };
    });
    restoredTabs++;
  }

  next.userLog = appendLog(
    next,
    user,
    'PEMULIHAN BACKUP',
    'BACKUP_RESTORE',
    'RESTORE',
    `Memulihkan ${restoredTabs} tab dari file backup JSON`
  );
  saveLocalPortalData(next, storage);
  return { data: next, restoredTabs };
}

export function validateSafeEvidenceUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^data:image\/(png|jpeg|webp);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isAllowedEvidenceMime(mimeType: string): boolean {
  return ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mimeType.toLowerCase());
}
