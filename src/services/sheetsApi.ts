import {
  SHEET_NAMES,
  REQUIRED_13_SHEETS,
  SHEET_HEADERS,
  DASHBOARD_FORMULA_ROWS,
  KPI_VIEW_FORMULA_ROWS,
  buildInitialVehicleRows,
  buildInitialDriverRows,
  JAKARTA_TIMEZONE,
  ROLE_PRESETS,
  SPREADSHEET_NAME,
} from '../constants/schema';
import type {
  PortalData,
  VehicleRecord,
  DriverRecord,
  RepairRecord,
  AccidentRecord,
  InvestigationRecord,
  ResponsibilityRecord,
  PaymentRecord,
  VehicleInspectionRecord,
  DriverInspectionRecord,
  DriverEvaluationRecord,
  UserLogRecord,
  UserAccessRecord,
  RoleName,
  PortalTabId,
} from '../types/portal';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

export class SheetsPermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SheetsPermissionError';
  }
}

interface SheetMetaEntry {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export function formatJakartaDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${d}/${m}/${y}`;
}

export function formatJakartaDateTime(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function parseNumericCell(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val)
    .replace(/Rp\.?/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(/,/g, '.');
  const num = parseFloat(cleaned.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

export function generateNextId(existingIds: string[], prefix: string, digits: number): string {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const id of existingIds) {
    const match = String(id || '').trim().match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(digits, '0')}`;
}

function findNextEmptyRowFromColumnA(colAValues: unknown[][]): number {
  // Row 1 is header, data starts at row 2
  let lastFilled = 1;
  for (let i = 1; i < colAValues.length; i++) {
    const cell = colAValues[i]?.[0];
    if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
      lastFilled = i + 1;
    }
  }
  return lastFilled + 1;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new SheetsAuthError('Sesi Google Anda telah kedaluwarsa. Silakan masuk kembali.');
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const rawMsg =
      body?.error?.message ||
      `Permintaan Google Sheets gagal (HTTP ${res.status}).`;

    if (res.status === 403) {
      throw new SheetsPermissionError(
        `Akses ditolak Google Sheets (403): ${rawMsg}. Pastikan akun Google Anda memiliki izin Editor pada spreadsheet ini dan centang izin Google Sheets saat login.`
      );
    }
    if (res.status === 404) {
      throw new Error(
        `Spreadsheet tidak ditemukan (404). Periksa kembali Spreadsheet ID atau buat spreadsheet baru dari menu Backup & Sync.`
      );
    }
    throw new Error(rawMsg);
  }
  return body as T;
}

async function fetchSpreadsheetMeta(
  spreadsheetId: string,
  token: string
): Promise<{ title: string; sheets: SheetMetaEntry[]; canonicalToActual: Map<string, SheetMetaEntry> }> {
  const meta = await sheetsFetch<{
    properties?: { title?: string };
    sheets?: {
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  }>(
    `${SHEETS_BASE}/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`,
    token
  );

  const sheets: SheetMetaEntry[] = (meta.sheets || [])
    .map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || '',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    }))
    .filter((s) => s.title !== '');

  const canonicalToActual = new Map<string, SheetMetaEntry>();
  for (const s of sheets) {
    canonicalToActual.set(s.title.trim().toUpperCase(), s);
  }

  return {
    title: meta.properties?.title || SPREADSHEET_NAME,
    sheets,
    canonicalToActual,
  };
}

async function resolveActualSheetTitle(
  spreadsheetId: string,
  token: string,
  canonicalName: string
): Promise<string> {
  const meta = await fetchSpreadsheetMeta(spreadsheetId, token);
  const found = meta.canonicalToActual.get(canonicalName.trim().toUpperCase());
  return found ? found.title : canonicalName;
}

async function getNextRowForSheet(
  spreadsheetId: string,
  token: string,
  sheetName: string
): Promise<{ nextRow: number; existingIds: string[]; actualTitle: string }> {
  const actualTitle = await resolveActualSheetTitle(spreadsheetId, token, sheetName);
  // Use unbounded column A:A so it NEVER throws grid-limits errors regardless of row count!
  const range = encodeURIComponent(`${escapeSheetTitle(actualTitle)}!A:A`);
  const res = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${spreadsheetId}/values/${range}`,
    token
  );
  const values = res.values || [];
  const nextRow = findNextEmptyRowFromColumnA(values);
  const existingIds = values
    .slice(1)
    .map((r) => String(r?.[0] || '').trim())
    .filter(Boolean);
  return { nextRow, existingIds, actualTitle };
}

async function writeRowAt(
  spreadsheetId: string,
  token: string,
  actualSheetTitle: string,
  rowIndex: number,
  rowValues: (string | number)[]
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetTitle(actualSheetTitle)}!A${rowIndex}`);
  await sheetsFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
}

async function updateRangeCells(
  spreadsheetId: string,
  token: string,
  a1Range: string,
  values: (string | number)[][]
): Promise<void> {
  const range = encodeURIComponent(a1Range);
  await sheetsFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );
}

export async function appendUserLog(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  aktivitas: string,
  modul: string,
  idData: string,
  keterangan: string
): Promise<void> {
  try {
    const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
      spreadsheetId,
      token,
      SHEET_NAMES.USER_LOG
    );
    const idLog = generateNextId(existingIds, 'LOG', 4);
    await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
      idLog,
      formatJakartaDateTime(),
      user.email || '-',
      user.name || 'Pengguna Portal',
      aktivitas,
      modul,
      idData,
      keterangan,
    ]);
  } catch (err) {
    // Audit log must never break the primary transaction
    console.warn('Gagal mencatat USER_LOG (transaksi utama tetap aman):', err);
  }
}

export function createEmptyPortalData(spreadsheetTitle = SPREADSHEET_NAME): PortalData {
  return {
    spreadsheetTitle,
    existingSheets: [],
    missingSheets: [...REQUIRED_13_SHEETS],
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
    userLog: [],
    hakAkses: [],
    lastSyncedAt: null,
  };
}

export async function fetchPortalData(
  spreadsheetId: string,
  token: string
): Promise<PortalData> {
  const meta = await fetchSpreadsheetMeta(spreadsheetId, token);

  const existingCanonical = new Set<string>();
  meta.sheets.forEach((s) => existingCanonical.add(s.title.trim().toUpperCase()));

  const existingSheets = meta.sheets.map((s) => s.title.trim().toUpperCase());
  const missingSheets = REQUIRED_13_SHEETS.filter(
    (name) => !existingCanonical.has(name.toUpperCase())
  );

  const targetReadableCanonical = [
    SHEET_NAMES.MASTER_KENDARAAN,
    SHEET_NAMES.MASTER_SUPIR,
    SHEET_NAMES.DATA_PERBAIKAN,
    SHEET_NAMES.DATA_KECELAKAAN,
    SHEET_NAMES.INVESTIGASI,
    SHEET_NAMES.TANGGUNG_JAWAB,
    SHEET_NAMES.PEMBAYARAN,
    SHEET_NAMES.INSPEKSI_MOBIL,
    SHEET_NAMES.INSPEKSI_PENGEMUDI,
    SHEET_NAMES.EVALUASI_PENGEMUDI,
    SHEET_NAMES.USER_LOG,
    SHEET_NAMES.HAK_AKSES,
  ];

  const readablePairs = targetReadableCanonical
    .map((canonical) => ({
      canonical,
      actual: meta.canonicalToActual.get(canonical.toUpperCase()),
    }))
    .filter((p): p is { canonical: (typeof targetReadableCanonical)[number]; actual: SheetMetaEntry } =>
      Boolean(p.actual)
    );

  const valueMap: Record<string, string[][]> = {};
  if (readablePairs.length > 0) {
    // CRITICAL FIX: Request unbounded sheet name `'SheetName'` (NOT A1:AN2500!)
    // so sheets with 10 or 26 columns NEVER fail with HTTP 400 "exceeds grid limits"!
    const params = readablePairs
      .map((p) => `ranges=${encodeURIComponent(escapeSheetTitle(p.actual.title))}`)
      .join('&');

    const batch = await sheetsFetch<{
      valueRanges?: { range?: string; values?: string[][] }[];
    }>(`${SHEETS_BASE}/${spreadsheetId}/values:batchGet?${params}`, token);

    (batch.valueRanges || []).forEach((vr, idx) => {
      const pair = readablePairs[idx];
      if (pair) {
        valueMap[pair.canonical] = vr.values || [];
      }
    });
  }

  const getRows = (name: string) => {
    const all = valueMap[name] || [];
    return all
      .map((row, idx) => ({ row, rowIndex: idx + 1 }))
      .slice(1)
      .filter(({ row }) => String(row?.[0] || '').trim() !== '');
  };

  const kendaraan: VehicleRecord[] = getRows(SHEET_NAMES.MASTER_KENDARAAN).map(({ row, rowIndex }) => ({
    rowIndex,
    idKendaraan: String(row[0] || ''),
    noPolisi: String(row[1] || ''),
    noBody: String(row[2] || ''),
    merk: String(row[3] || ''),
    tipe: String(row[4] || ''),
    tahun: String(row[5] || ''),
    noRangka: String(row[6] || ''),
    kmTerakhir: parseNumericCell(row[7]),
    statusKendaraan: String(row[8] || 'AKTIF').trim().toUpperCase(),
    tanggalInput: String(row[9] || ''),
    noMesin: String(row[10] || ''),
    masaBerlakuStnk: String(row[11] || ''),
    masaBerlakuKir: String(row[12] || ''),
    masaBerlakuKp: String(row[13] || ''),
  }));

  const supir: DriverRecord[] = getRows(SHEET_NAMES.MASTER_SUPIR).map(({ row, rowIndex }) => ({
    rowIndex,
    idSupir: String(row[0] || ''),
    namaSupir: String(row[1] || ''),
    noHp: String(row[2] || ''),
    noSim: String(row[3] || ''),
    jenisSim: String(row[4] || ''),
    masaBerlakuSim: String(row[5] || ''),
    alamat: String(row[6] || ''),
    statusSupir: String(row[7] || 'AKTIF').trim().toUpperCase(),
    tanggalInput: String(row[8] || ''),
    tanggalLahir: String(row[9] || ''),
    mulaiBekerja: String(row[10] || ''),
    fotoSim: String(row[11] || ''),
    fotoKtp: String(row[12] || ''),
    fotoProfil: String(row[13] || ''),
  }));

  const perbaikan: RepairRecord[] = getRows(SHEET_NAMES.DATA_PERBAIKAN).map(({ row, rowIndex }) => {
    const sparepart = parseNumericCell(row[9]);
    const jasa = parseNumericCell(row[10]);
    const total =
      row[11] !== undefined && String(row[11]).trim() !== ''
        ? parseNumericCell(row[11])
        : sparepart + jasa;
    return {
      rowIndex,
      idPerbaikan: String(row[0] || ''),
      tanggalMasuk: String(row[1] || ''),
      noBody: String(row[2] || ''),
      kmKendaraan: parseNumericCell(row[3]),
      jenisPerbaikan: String(row[4] || ''),
      keluhan: String(row[5] || ''),
      kerusakan: String(row[6] || ''),
      tindakan: String(row[7] || ''),
      namaBengkel: String(row[8] || ''),
      biayaSparepart: sparepart,
      biayaJasa: jasa,
      totalBiaya: total,
      tanggalSelesai: String(row[12] || ''),
      status: String(row[13] || 'PROSES').trim().toUpperCase(),
      linkDokumentasi: String(row[14] || ''),
      keterangan: String(row[15] || ''),
    };
  });

  const kecelakaan: AccidentRecord[] = getRows(SHEET_NAMES.DATA_KECELAKAAN).map(({ row, rowIndex }) => ({
    rowIndex,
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

  const investigasi: InvestigationRecord[] = getRows(SHEET_NAMES.INVESTIGASI).map(({ row, rowIndex }) => ({
    rowIndex,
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

  const tanggungJawab: ResponsibilityRecord[] = getRows(SHEET_NAMES.TANGGUNG_JAWAB).map(({ row, rowIndex }) => ({
    rowIndex,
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

  const pembayaran: PaymentRecord[] = getRows(SHEET_NAMES.PEMBAYARAN).map(({ row, rowIndex }) => ({
    rowIndex,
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

  const inspeksiMobil: VehicleInspectionRecord[] = getRows(SHEET_NAMES.INSPEKSI_MOBIL).map(({ row, rowIndex }) => ({
    rowIndex,
    idInspeksi: String(row[0] || ''),
    tanggal: String(row[1] || ''),
    mingguKe: String(row[2] || ''),
    noBody: String(row[3] || ''),
    noPolisi: String(row[4] || ''),
    kmKendaraan: parseNumericCell(row[5]),
    aspek: Array.from({ length: 9 }, (_, i) => String(row[6 + i] || 'BAIK')),
    hasilAkhir: String(row[15] || 'LAIK OPERASIONAL'),
    petugas: String(row[16] || ''),
    keterangan: String(row[17] || ''),
  }));

  const inspeksiPengemudi: DriverInspectionRecord[] = getRows(SHEET_NAMES.INSPEKSI_PENGEMUDI).map(({ row, rowIndex }) => ({
    rowIndex,
    idInspeksi: String(row[0] || ''),
    tanggal: String(row[1] || ''),
    idSupir: String(row[2] || ''),
    namaSupir: String(row[3] || ''),
    parameter: Array.from({ length: 18 }, (_, i) => String(row[4 + i] || 'YA')),
    totalSkor: parseNumericCell(row[22]),
    statusKelaikan: String(row[23] || ''),
    petugas: String(row[24] || ''),
    keterangan: String(row[25] || ''),
  }));

  const evaluasiPengemudi: DriverEvaluationRecord[] = getRows(SHEET_NAMES.EVALUASI_PENGEMUDI).map(({ row, rowIndex }) => ({
    rowIndex,
    idEvaluasi: String(row[0] || ''),
    tanggal: String(row[1] || ''),
    idSupir: String(row[2] || ''),
    namaSupir: String(row[3] || ''),
    parameter: Array.from({ length: 31 }, (_, i) => String(row[4 + i] || 'YA')),
    totalSkor: parseNumericCell(row[35]),
    persentase: parseNumericCell(row[36]),
    kategori: String(row[37] || ''),
    evaluator: String(row[38] || ''),
    keterangan: String(row[39] || ''),
  }));

  const userLog: UserLogRecord[] = getRows(SHEET_NAMES.USER_LOG).map(({ row, rowIndex }) => ({
    rowIndex,
    idLog: String(row[0] || ''),
    tanggalAktivitas: String(row[1] || ''),
    emailUser: String(row[2] || ''),
    namaUser: String(row[3] || ''),
    aktivitas: String(row[4] || ''),
    modul: String(row[5] || ''),
    idData: String(row[6] || ''),
    keterangan: String(row[7] || ''),
  }));

  const hakAkses: UserAccessRecord[] = getRows(SHEET_NAMES.HAK_AKSES).map(({ row, rowIndex }) => {
    const roleVal = String(row[2] || 'VIEWER').trim().toUpperCase() as RoleName;
    const validRole: RoleName = ROLE_PRESETS[roleVal] ? roleVal : 'VIEWER';
    const rawTabs = String(row[3] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean) as PortalTabId[];
    return {
      rowIndex,
      email: String(row[0] || '').trim(),
      nama: String(row[1] || '').trim(),
      role: validRole,
      allowedTabs: rawTabs.length > 0 ? rawTabs : ROLE_PRESETS[validRole].tabs,
      status: String(row[4] || 'AKTIF').trim().toUpperCase() === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
      updatedAt: String(row[5] || ''),
    };
  });

  return {
    spreadsheetTitle: meta.title,
    existingSheets,
    missingSheets,
    kendaraan,
    supir,
    perbaikan,
    kecelakaan,
    investigasi,
    tanggungJawab,
    pembayaran,
    inspeksiMobil,
    inspeksiPengemudi,
    evaluasiPengemudi,
    userLog,
    hakAkses,
    lastSyncedAt: formatJakartaDateTime(),
  };
}

export async function createNewKpmSpreadsheet(
  token: string,
  user: { email: string; name: string },
  includeSeedData: boolean
): Promise<string> {
  const allTabs = [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES];
  const created = await sheetsFetch<{ spreadsheetId: string }>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: SPREADSHEET_NAME,
        locale: 'id_ID',
        timeZone: JAKARTA_TIMEZONE,
      },
      sheets: allTabs.map((title) => ({
        properties: {
          title,
          gridProperties: {
            rowCount: 1000,
            columnCount: title === SHEET_NAMES.EVALUASI_PENGEMUDI ? 45 : 30,
          },
        },
      })),
    }),
  });

  await initializeDatabaseSheets(created.spreadsheetId, token, user, includeSeedData);
  return created.spreadsheetId;
}

export async function initializeDatabaseSheets(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  includeSeedData: boolean
): Promise<{ createdTabs: string[]; seededVehicles: boolean; seededDrivers: boolean }> {
  const meta = await fetchSpreadsheetMeta(spreadsheetId, token);
  const current = await fetchPortalData(spreadsheetId, token);
  const allNeeded = [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES];

  const batchRequests: Record<string, unknown>[] = [];
  const toCreate: string[] = [];

  for (const name of allNeeded) {
    const existing = meta.canonicalToActual.get(name.toUpperCase());
    const minCols = name === SHEET_NAMES.EVALUASI_PENGEMUDI ? 45 : 30;
    if (!existing) {
      toCreate.push(name);
      batchRequests.push({
        addSheet: {
          properties: {
            title: name,
            gridProperties: {
              rowCount: 1000,
              columnCount: minCols,
            },
          },
        },
      });
    } else if (existing.columnCount < minCols) {
      batchRequests.push({
        updateSheetProperties: {
          properties: {
            sheetId: existing.sheetId,
            gridProperties: {
              columnCount: minCols,
            },
          },
          fields: 'gridProperties.columnCount',
        },
      });
    }
  }

  if (batchRequests.length > 0) {
    await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({ requests: batchRequests }),
    });
  }

  // Re-fetch actual titles after adding sheets
  const updatedMeta = await fetchSpreadsheetMeta(spreadsheetId, token);
  const titleOf = (canonical: string) =>
    updatedMeta.canonicalToActual.get(canonical.toUpperCase())?.title || canonical;

  const batchData: { range: string; values: (string | number)[][] }[] = [
    { range: `${escapeSheetTitle(titleOf(SHEET_NAMES.DASHBOARD))}!A1`, values: DASHBOARD_FORMULA_ROWS },
    { range: `${escapeSheetTitle(titleOf(SHEET_NAMES.KPI_VIEW))}!A1`, values: KPI_VIEW_FORMULA_ROWS },
  ];

  Object.entries(SHEET_HEADERS).forEach(([sheetName, headers]) => {
    batchData.push({
      range: `${escapeSheetTitle(titleOf(sheetName))}!A1`,
      values: [headers],
    });
  });

  const todayStr = formatJakartaDate();
  let seededVehicles = false;
  let seededDrivers = false;

  if (includeSeedData && current.kendaraan.length === 0) {
    batchData.push({
      range: `${escapeSheetTitle(titleOf(SHEET_NAMES.MASTER_KENDARAAN))}!A2`,
      values: buildInitialVehicleRows(todayStr),
    });
    seededVehicles = true;
  }

  if (includeSeedData && current.supir.length === 0) {
    batchData.push({
      range: `${escapeSheetTitle(titleOf(SHEET_NAMES.MASTER_SUPIR))}!A2`,
      values: buildInitialDriverRows(todayStr),
    });
    seededDrivers = true;
  }

  if (current.hakAkses.length === 0 && user.email) {
    batchData.push({
      range: `${escapeSheetTitle(titleOf(SHEET_NAMES.HAK_AKSES))}!A2`,
      values: [[
        user.email,
        user.name || 'Super Admin KPM Trans',
        'SUPER_ADMIN',
        ROLE_PRESETS.SUPER_ADMIN.tabs.join(','),
        'AKTIF',
        formatJakartaDateTime(),
      ]],
    });
  }

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: batchData,
    }),
  });

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'INISIALISASI DATABASE',
    'SISTEM',
    'SCHEMA-13',
    `Tab dibuat: ${toCreate.length}, Seed Armada: ${seededVehicles ? 'Ya (20)' : 'Tidak'}, Seed Supir: ${seededDrivers ? 'Ya (28)' : 'Tidak'}`
  );

  return { createdTabs: toCreate, seededVehicles, seededDrivers };
}

export async function addPerbaikanSheet(
  spreadsheetId: string,
  token: string,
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
  vehicles: VehicleRecord[]
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.DATA_PERBAIKAN
  );
  const idPerbaikan = generateNextId(existingIds, 'PRB', 4);
  const totalFormula = `=IF(AND(J${nextRow}="",K${nextRow}=""),"",N(J${nextRow})+N(K${nextRow}))`;
  const tglSelesai = payload.status === 'SELESAI' ? formatJakartaDate() : '';

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idPerbaikan,
    payload.tanggalMasuk || formatJakartaDate(),
    payload.noBody,
    payload.kmKendaraan,
    payload.jenisPerbaikan,
    payload.keluhan,
    payload.kerusakan,
    payload.tindakan,
    payload.namaBengkel,
    payload.biayaSparepart,
    payload.biayaJasa,
    totalFormula,
    tglSelesai,
    payload.status,
    payload.linkDokumentasi,
    payload.keterangan,
  ]);

  const matchedVehicle = vehicles.find(
    (v) => v.noBody.toUpperCase() === payload.noBody.toUpperCase()
  );
  if (matchedVehicle) {
    const vehicleTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.MASTER_KENDARAAN);
    const newKm = Math.max(matchedVehicle.kmTerakhir, payload.kmKendaraan);
    const newStatus = payload.status === 'PROSES' ? 'PERBAIKAN' : matchedVehicle.statusKendaraan;
    await updateRangeCells(
      spreadsheetId,
      token,
      `${escapeSheetTitle(vehicleTitle)}!H${matchedVehicle.rowIndex}:I${matchedVehicle.rowIndex}`,
      [[newKm, newStatus]]
    );
  }

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'TAMBAH PERBAIKAN',
    'DATA_PERBAIKAN',
    idPerbaikan,
    `Unit ${payload.noBody} (${payload.jenisPerbaikan}) - Status: ${payload.status}`
  );

  return idPerbaikan;
}

export async function updateStatusPerbaikanSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  repair: RepairRecord,
  vehicles: VehicleRecord[]
): Promise<void> {
  const today = formatJakartaDate();
  const repairTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.DATA_PERBAIKAN);
  await updateRangeCells(
    spreadsheetId,
    token,
    `${escapeSheetTitle(repairTitle)}!M${repair.rowIndex}:N${repair.rowIndex}`,
    [[today, 'SELESAI']]
  );

  const matchedVehicle = vehicles.find(
    (v) => v.noBody.toUpperCase() === repair.noBody.toUpperCase()
  );
  if (matchedVehicle) {
    const vehicleTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.MASTER_KENDARAAN);
    await updateRangeCells(
      spreadsheetId,
      token,
      `${escapeSheetTitle(vehicleTitle)}!I${matchedVehicle.rowIndex}`,
      [['AKTIF']]
    );
  }

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'SELESAIKAN PERBAIKAN',
    'DATA_PERBAIKAN',
    repair.idPerbaikan,
    `Perbaikan unit ${repair.noBody} selesai; status armada otomatis dikembalikan ke AKTIF`
  );
}

export async function addKendaraanSheet(
  spreadsheetId: string,
  token: string,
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
  }
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.MASTER_KENDARAAN
  );
  const idKendaraan = generateNextId(existingIds, 'KND', 3);

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idKendaraan,
    payload.noPolisi.toUpperCase(),
    payload.noBody.toUpperCase(),
    payload.merk,
    payload.tipe,
    payload.tahun,
    payload.noRangka,
    payload.kmTerakhir,
    payload.statusKendaraan,
    formatJakartaDate(),
    (payload.noMesin || '').trim(),
    (payload.masaBerlakuStnk || '').trim(),
    (payload.masaBerlakuKir || '').trim(),
    (payload.masaBerlakuKp || '').trim(),
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'TAMBAH ARMADA',
    'MASTER_KENDARAAN',
    idKendaraan,
    `Unit ${payload.noBody} (${payload.noPolisi})`
  );

  return idKendaraan;
}

export async function updateVehicleStatusSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  vehicle: VehicleRecord,
  newStatus: 'AKTIF' | 'PERBAIKAN'
): Promise<void> {
  const vehicleTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.MASTER_KENDARAAN);
  await updateRangeCells(
    spreadsheetId,
    token,
    `${escapeSheetTitle(vehicleTitle)}!I${vehicle.rowIndex}`,
    [[newStatus]]
  );
  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'UBAH STATUS ARMADA',
    'MASTER_KENDARAAN',
    vehicle.idKendaraan,
    `Status ${vehicle.noBody} diubah menjadi ${newStatus}`
  );
}

export async function addSupirSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  payload: {
    namaSupir: string;
    noHp: string;
    noSim: string;
    jenisSim: string;
    masaBerlakuSim: string;
    alamat: string;
    statusSupir: 'AKTIF' | 'NONAKTIF';
  }
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.MASTER_SUPIR
  );
  const idSupir = generateNextId(existingIds, 'SPR', 3);

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idSupir,
    payload.namaSupir,
    payload.noHp,
    payload.noSim,
    payload.jenisSim,
    payload.masaBerlakuSim,
    payload.alamat,
    payload.statusSupir,
    formatJakartaDate(),
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'TAMBAH SUPIR',
    'MASTER_SUPIR',
    idSupir,
    `Supir ${payload.namaSupir} (${payload.jenisSim})`
  );

  return idSupir;
}

export async function updateSupirStatusSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  driver: DriverRecord,
  newStatus: 'AKTIF' | 'NONAKTIF'
): Promise<void> {
  const driverTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.MASTER_SUPIR);
  await updateRangeCells(
    spreadsheetId,
    token,
    `${escapeSheetTitle(driverTitle)}!H${driver.rowIndex}`,
    [[newStatus]]
  );
  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'UBAH STATUS SUPIR',
    'MASTER_SUPIR',
    driver.idSupir,
    `Status ${driver.namaSupir} diubah menjadi ${newStatus}`
  );
}

export async function addInspeksiMobilSheet(
  spreadsheetId: string,
  token: string,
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
  vehicles: VehicleRecord[]
): Promise<{ idInspeksi: string; hasilAkhir: string }> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.INSPEKSI_MOBIL
  );
  const idInspeksi = generateNextId(existingIds, 'INM', 4);
  const matchedVehicle = vehicles.find(
    (v) => v.noBody.toUpperCase() === payload.noBody.toUpperCase()
  );
  const noPolisi = matchedVehicle?.noPolisi || '-';
  const hasIssue = payload.aspek.some((a) => a === 'PERLU PERBAIKAN');
  const hasilAkhir = hasIssue ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL';

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idInspeksi,
    payload.tanggal || formatJakartaDate(),
    payload.mingguKe,
    payload.noBody,
    noPolisi,
    payload.kmKendaraan,
    ...payload.aspek,
    hasilAkhir,
    payload.petugas || user.name,
    payload.keterangan,
  ]);

  if (matchedVehicle) {
    const vehicleTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.MASTER_KENDARAAN);
    const newKm = Math.max(matchedVehicle.kmTerakhir, payload.kmKendaraan);
    const newStatus = hasIssue ? 'PERBAIKAN' : matchedVehicle.statusKendaraan;
    await updateRangeCells(
      spreadsheetId,
      token,
      `${escapeSheetTitle(vehicleTitle)}!H${matchedVehicle.rowIndex}:I${matchedVehicle.rowIndex}`,
      [[newKm, newStatus]]
    );
  }

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'INSPEKSI MOBIL',
    'INSPEKSI_MOBIL',
    idInspeksi,
    `Unit ${payload.noBody} (${payload.mingguKe}) - Hasil: ${hasilAkhir}`
  );

  return { idInspeksi, hasilAkhir };
}

export async function addInspeksiPengemudiSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    petugas: string;
    keterangan: string;
  }
): Promise<{ idInspeksi: string; totalSkor: number; statusKelaikan: string }> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.INSPEKSI_PENGEMUDI
  );
  const idInspeksi = generateNextId(existingIds, 'INP', 4);
  const totalSkor = payload.parameter.filter((p) => p === 'YA').length;
  const statusKelaikan =
    totalSkor === 18
      ? 'SIAP OPERASIONAL'
      : totalSkor >= 15
      ? 'CATATAN RINGAN'
      : 'PERLU PEMERIKSAAN';

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idInspeksi,
    payload.tanggal || formatJakartaDate(),
    payload.idSupir,
    payload.namaSupir,
    ...payload.parameter,
    totalSkor,
    statusKelaikan,
    payload.petugas || user.name,
    payload.keterangan,
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'INSPEKSI PENGEMUDI',
    'INSPEKSI_PENGEMUDI',
    idInspeksi,
    `${payload.namaSupir} - Skor ${totalSkor}/18 (${statusKelaikan})`
  );

  return { idInspeksi, totalSkor, statusKelaikan };
}

export async function addEvaluasiPengemudiSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    evaluator: string;
    keterangan: string;
  }
): Promise<{ idEvaluasi: string; totalSkor: number; persentase: number; kategori: string }> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.EVALUASI_PENGEMUDI
  );
  const idEvaluasi = generateNextId(existingIds, 'EVP', 4);
  const totalSkor = payload.parameter.filter((p) => p === 'YA').length;
  const persentase = Math.round((totalSkor / 31) * 100);
  const kategori =
    persentase >= 90 ? 'SANGAT BAIK' : persentase >= 75 ? 'BAIK' : 'PERLU PEMBINAAN';

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idEvaluasi,
    payload.tanggal || formatJakartaDate(),
    payload.idSupir,
    payload.namaSupir,
    ...payload.parameter,
    totalSkor,
    persentase,
    kategori,
    payload.evaluator || user.name,
    payload.keterangan,
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'EVALUASI PENGEMUDI',
    'EVALUASI_PENGEMUDI',
    idEvaluasi,
    `${payload.namaSupir} - Skor ${totalSkor}/31 (${persentase}% - ${kategori})`
  );

  return { idEvaluasi, totalSkor, persentase, kategori };
}

export async function addKecelakaanSheet(
  spreadsheetId: string,
  token: string,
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
  }
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.DATA_KECELAKAAN
  );
  const idKecelakaan = generateNextId(existingIds, 'KCL', 4);

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idKecelakaan,
    payload.tanggalKejadian || formatJakartaDate(),
    payload.noBody,
    payload.namaSupir,
    payload.lokasiKejadian,
    payload.kronologiKejadian,
    payload.jenisKecelakaan,
    payload.kerusakanKendaraan,
    payload.kerusakanPihakKetiga,
    payload.estimasiBiaya,
    payload.statusInvestigasi || 'MENUNGGU INVESTIGASI',
    payload.linkDokumentasi,
    payload.keterangan,
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'LAPOR KECELAKAAN',
    'DATA_KECELAKAAN',
    idKecelakaan,
    `Unit ${payload.noBody}, Supir ${payload.namaSupir} di ${payload.lokasiKejadian}`
  );

  return idKecelakaan;
}

export async function addInvestigasiSheet(
  spreadsheetId: string,
  token: string,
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
  accidents: AccidentRecord[]
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.INVESTIGASI
  );
  const idInvestigasi = generateNextId(existingIds, 'INV', 4);

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idInvestigasi,
    payload.idKecelakaan,
    payload.tanggalInvestigasi || formatJakartaDate(),
    payload.petugasInvestigasi || user.name,
    payload.faktaKejadian,
    payload.buktiPendukung,
    payload.keteranganSupir,
    payload.keteranganSaksi,
    payload.hasilInvestigasi,
    payload.faktorPenyebab,
    payload.rekomendasi,
    payload.linkDokumen,
  ]);

  const acc = accidents.find((a) => a.idKecelakaan === payload.idKecelakaan);
  if (acc) {
    const accTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.DATA_KECELAKAAN);
    await updateRangeCells(
      spreadsheetId,
      token,
      `${escapeSheetTitle(accTitle)}!K${acc.rowIndex}`,
      [['SELESAI INVESTIGASI']]
    );
  }

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'TAMBAH INVESTIGASI',
    'INVESTIGASI',
    idInvestigasi,
    `Investigasi untuk ${payload.idKecelakaan} oleh ${payload.petugasInvestigasi || user.name}`
  );

  return idInvestigasi;
}

export async function addTanggungJawabSheet(
  spreadsheetId: string,
  token: string,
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
  }
): Promise<string> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.TANGGUNG_JAWAB
  );
  const idTanggungJawab = generateNextId(existingIds, 'TJ', 4);

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idTanggungJawab,
    payload.idKecelakaan,
    payload.idSupir,
    payload.tanggalKeputusan || formatJakartaDate(),
    payload.hasilPenetapan,
    payload.pihakBertanggungJawab,
    payload.persentaseTanggungJawab,
    payload.nilaiTanggungJawab,
    payload.alasanPenetapan,
    payload.statusKesepakatan,
    payload.linkBeritaAcara,
    payload.keterangan,
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'TETAPKAN TANGGUNG JAWAB',
    'TANGGUNG_JAWAB',
    idTanggungJawab,
    `${payload.idKecelakaan} - Nilai ${formatRupiah(payload.nilaiTanggungJawab)}`
  );

  return idTanggungJawab;
}

export async function addPembayaranSheet(
  spreadsheetId: string,
  token: string,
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
  tanggungJawabList: ResponsibilityRecord[],
  pembayaranList: PaymentRecord[]
): Promise<{ idPembayaran: string; sisaTanggungan: number }> {
  const { nextRow, existingIds, actualTitle } = await getNextRowForSheet(
    spreadsheetId,
    token,
    SHEET_NAMES.PEMBAYARAN
  );
  const idPembayaran = generateNextId(existingIds, 'BYR', 4);
  const tj = tanggungJawabList.find((t) => t.idTanggungJawab === payload.idTanggungJawab);
  const totalTanggungan = tj ? tj.nilaiTanggungJawab : 0;
  const previousPaid = pembayaranList
    .filter((p) => p.idTanggungJawab === payload.idTanggungJawab)
    .reduce((sum, p) => sum + p.jumlahPembayaran, 0);

  const sisaTanggungan = Math.max(0, totalTanggungan - (previousPaid + payload.jumlahPembayaran));

  await writeRowAt(spreadsheetId, token, actualTitle, nextRow, [
    idPembayaran,
    payload.idTanggungJawab,
    payload.tanggalPembayaran || formatJakartaDate(),
    payload.jumlahPembayaran,
    payload.metodePembayaran,
    payload.buktiPembayaran,
    payload.penerimaPembayaran,
    sisaTanggungan,
    payload.keterangan,
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'CATAT PEMBAYARAN TJ',
    'PEMBAYARAN',
    idPembayaran,
    `${payload.idTanggungJawab} bayar ${formatRupiah(payload.jumlahPembayaran)}, sisa ${formatRupiah(sisaTanggungan)}`
  );

  return { idPembayaran, sisaTanggungan };
}

export async function saveUserAccessSheet(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  existingSheets: string[],
  entry: {
    rowIndex?: number;
    email: string;
    nama: string;
    role: RoleName;
    allowedTabs: PortalTabId[];
    status: 'AKTIF' | 'NONAKTIF';
  }
): Promise<void> {
  if (!existingSheets.map((s) => s.toUpperCase()).includes(SHEET_NAMES.HAK_AKSES)) {
    await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: SHEET_NAMES.HAK_AKSES } } }],
      }),
    });
    await writeRowAt(spreadsheetId, token, SHEET_NAMES.HAK_AKSES, 1, SHEET_HEADERS[SHEET_NAMES.HAK_AKSES]);
  }

  const actualTitle = await resolveActualSheetTitle(spreadsheetId, token, SHEET_NAMES.HAK_AKSES);
  const targetRow = entry.rowIndex
    ? entry.rowIndex
    : (await getNextRowForSheet(spreadsheetId, token, SHEET_NAMES.HAK_AKSES)).nextRow;

  await writeRowAt(spreadsheetId, token, actualTitle, targetRow, [
    entry.email.trim().toLowerCase(),
    entry.nama.trim(),
    entry.role,
    entry.allowedTabs.join(','),
    entry.status,
    formatJakartaDateTime(),
  ]);

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    entry.rowIndex ? 'UBAH HAK AKSES' : 'TAMBAH HAK AKSES',
    'HAK_AKSES',
    entry.email,
    `Role ${entry.role} (${entry.allowedTabs.length} menu) - Status ${entry.status}`
  );
}

export async function restoreBackupToSheets(
  spreadsheetId: string,
  token: string,
  user: { email: string; name: string },
  backupPayload: Record<string, (string | number)[][]>
): Promise<number> {
  const meta = await fetchSpreadsheetMeta(spreadsheetId, token);
  const restorableTabs = [
    SHEET_NAMES.MASTER_KENDARAAN,
    SHEET_NAMES.MASTER_SUPIR,
    SHEET_NAMES.DATA_PERBAIKAN,
    SHEET_NAMES.DATA_KECELAKAAN,
    SHEET_NAMES.INVESTIGASI,
    SHEET_NAMES.TANGGUNG_JAWAB,
    SHEET_NAMES.PEMBAYARAN,
    SHEET_NAMES.INSPEKSI_MOBIL,
    SHEET_NAMES.INSPEKSI_PENGEMUDI,
    SHEET_NAMES.EVALUASI_PENGEMUDI,
    SHEET_NAMES.HAK_AKSES,
  ];

  let restoredTabsCount = 0;

  for (const tabName of restorableTabs) {
    const rows = backupPayload[tabName];
    if (!Array.isArray(rows)) continue;

    const sheetEntry = meta.canonicalToActual.get(tabName.toUpperCase());
    if (!sheetEntry) continue;

    // Clear all rows from row 2 downwards safely using row range `2:1000`
    const clearEndRow = Math.max(sheetEntry.rowCount, 2);
    const clearRange = encodeURIComponent(`${escapeSheetTitle(sheetEntry.title)}!2:${clearEndRow}`);
    await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}/values/${clearRange}:clear`, token, {
      method: 'POST',
      body: JSON.stringify({}),
    });

    if (rows.length > 0) {
      const normalizedRows =
        tabName === SHEET_NAMES.DATA_PERBAIKAN
          ? rows.map((r, idx) => {
              const rowNum = idx + 2;
              const copy = [...r];
              copy[11] = `=IF(AND(J${rowNum}="",K${rowNum}=""),"",N(J${rowNum})+N(K${rowNum}))`;
              return copy;
            })
          : rows;

      await updateRangeCells(
        spreadsheetId,
        token,
        `${escapeSheetTitle(sheetEntry.title)}!A2`,
        normalizedRows
      );
    }
    restoredTabsCount++;
  }

  await appendUserLog(
    spreadsheetId,
    token,
    user,
    'PEMULIHAN BACKUP',
    'BACKUP_RESTORE',
    'RESTORE',
    `Memulihkan ${restoredTabsCount} tab database dari file backup JSON`
  );

  return restoredTabsCount;
}
