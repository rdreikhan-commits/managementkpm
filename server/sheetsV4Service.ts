import { google, type sheets_v4 } from 'googleapis';
import {
  ALL_PORTAL_TABS,
  DASHBOARD_FORMULA_ROWS,
  DEFAULT_SPREADSHEET_ID,
  KPI_VIEW_FORMULA_ROWS,
  REQUIRED_13_SHEETS,
  ROLE_PRESETS,
  SHEET_HEADERS,
  SHEET_NAMES,
  SPREADSHEET_NAME,
  buildInitialDriverRows,
  buildInitialVehicleRows,
} from '../src/constants/schema';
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
} from '../src/types/portal';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  formatRupiah,
  generateNextId,
  parseNumericCell,
} from '../src/services/sheetsApi';

const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
const SPREADSHEET_ID_REGEX = /^[a-zA-Z0-9-_]{10,120}$/;
const ALLOWED_SHEET_NAME_SET = new Set<string>(Object.values(SHEET_NAMES));
const VALID_ROLE_NAMES = Object.keys(ROLE_PRESETS) as RoleName[];
const VALID_TAB_IDS = ALL_PORTAL_TABS.map((t) => t.id);

export const ALLOWED_SHEETS_V4_ACTIONS = new Set([
  'syncAll',
  'setupDatabase',
  'addPerbaikan',
  'updateStatusPerbaikan',
  'addKendaraan',
  'updateKendaraan',
  'deleteKendaraan',
  'updateVehicleStatus',
  'addSupir',
  'updateSupir',
  'deleteSupir',
  'updateSupirStatus',
  'addKecelakaan',
  'addInvestigasi',
  'addTanggungJawab',
  'addPembayaran',
  'addInspeksiMobil',
  'addInspeksiPengemudi',
  'addEvaluasiPengemudi',
  'saveAccessControl',
  'deleteAccessControl',
  'importBackupJson',
] as const);

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  source: 'json' | 'split_env';
}

export interface SheetsV4Status {
  configured: boolean;
  serviceAccountEmail: string | null;
  spreadsheetId: string;
  credentialSource: 'json' | 'split_env' | 'none';
  error?: string;
}

export interface SheetActor {
  email: string;
  name: string;
}

/**
 * Validasi ketat format Spreadsheet ID Google Sheets.
 */
export function isValidSpreadsheetId(id: string): boolean {
  return SPREADSHEET_ID_REGEX.test(String(id || '').trim());
}

/**
 * Ekstrak Spreadsheet ID dari ID mentah atau URL Google Sheets lalu validasi.
 */
export function resolveSpreadsheetId(overrideId?: string): string {
  const candidates = [
    overrideId,
    process.env.GOOGLE_SPREADSHEET_ID,
    process.env.VITE_SPREADSHEET_ID,
    DEFAULT_SPREADSHEET_ID,
  ];
  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    const urlMatch = trimmed.match(/\/d\/([a-zA-Z0-9-_]{10,120})/);
    const extracted = urlMatch ? urlMatch[1] : trimmed;
    if (isValidSpreadsheetId(extracted)) {
      return extracted;
    }
  }
  return DEFAULT_SPREADSHEET_ID;
}

/**
 * Pastikan nama tab termasuk allowlist 14 tab resmi KPM Trans.
 */
export function isAllowedSheetName(sheetName: string): boolean {
  return ALLOWED_SHEET_NAME_SET.has(String(sheetName || '').trim().toUpperCase());
}

/**
 * Netralisasi potensi Formula Injection (DDE / Excel / Sheets) untuk data input pengguna.
 * Nilai numerik murni tetap dipertahankan sebagai angka agar rumus SUM/COUNTIF bekerja normal.
 */
export function sanitizeSpreadsheetCell(value: unknown): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'boolean') {
    return value ? 'YA' : 'TIDAK';
  }
  const str = String(value ?? '').replace(/\0/g, '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function sanitizeRowValues(values: unknown[]): (string | number)[] {
  return values.map((v) => sanitizeSpreadsheetCell(v));
}

function normalizePrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
}

/**
 * Membaca kredensial Service Account secara aman HANYA dari environment variable server.
 * Mendukung GOOGLE_SERVICE_ACCOUNT_JSON (raw JSON atau Base64) atau pasangan
 * GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_PRIVATE_KEY.
 */
export function loadServiceAccountCredentials(
  env: Record<string, string | undefined> = process.env
): { credentials: ServiceAccountCredentials | null; error?: string } {
  const rawJson = String(env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as {
        client_email?: unknown;
        private_key?: unknown;
      };
      const email = String(parsed.client_email || '').trim();
      const privateKey = normalizePrivateKey(String(parsed.private_key || ''));
      if (!email || !privateKey || !privateKey.includes('BEGIN')) {
        return {
          credentials: null,
          error:
            'GOOGLE_SERVICE_ACCOUNT_JSON tidak memiliki client_email atau private_key yang valid.',
        };
      }
      return {
        credentials: {
          client_email: email,
          private_key: privateKey,
          source: 'json',
        },
      };
    } catch {
      return {
        credentials: null,
        error:
          'Format GOOGLE_SERVICE_ACCOUNT_JSON tidak valid. Salin utuh isi file credentials.json (atau versi Base64).',
      };
    }
  }

  const email = String(env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKey = normalizePrivateKey(String(env.GOOGLE_PRIVATE_KEY || ''));
  if (email || privateKey) {
    if (!email || !privateKey || !privateKey.includes('BEGIN')) {
      return {
        credentials: null,
        error:
          'Lengkapi kedua variabel GOOGLE_SERVICE_ACCOUNT_EMAIL dan GOOGLE_PRIVATE_KEY dari credentials.json.',
      };
    }
    return {
      credentials: {
        client_email: email,
        private_key: privateKey,
        source: 'split_env',
      },
    };
  }

  return { credentials: null };
}

export function getSheetsV4Status(overrideSpreadsheetId?: string): SheetsV4Status {
  const spreadsheetId = resolveSpreadsheetId(overrideSpreadsheetId);
  const { credentials, error } = loadServiceAccountCredentials();
  if (!credentials) {
    return {
      configured: false,
      serviceAccountEmail: null,
      spreadsheetId,
      credentialSource: 'none',
      error,
    };
  }
  return {
    configured: true,
    serviceAccountEmail: credentials.client_email,
    spreadsheetId,
    credentialSource: credentials.source,
  };
}

function createSheetsClient(): { sheets: sheets_v4.Sheets; serviceAccountEmail: string } {
  const { credentials, error } = loadServiceAccountCredentials();
  if (!credentials) {
    throw new Error(
      error ||
        'Service Account Google Cloud belum dikonfigurasi di server. Tambahkan GOOGLE_SERVICE_ACCOUNT_JSON di panel Secrets.'
    );
  }

  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: SHEETS_SCOPES,
  });

  return {
    sheets: google.sheets({ version: 'v4', auth }),
    serviceAccountEmail: credentials.client_email,
  };
}

export function formatGoogleSheetsError(err: unknown, serviceAccountEmail?: string | null): string {
  const raw = err instanceof Error ? err.message : String(err || 'Kesalahan Google Sheets API v4');
  const status =
    (err as { code?: number; status?: number; response?: { status?: number } })?.code ||
    (err as { status?: number })?.status ||
    (err as { response?: { status?: number } })?.response?.status;

  if (status === 403 || /permission|caller does not have permission/i.test(raw)) {
    const emailHint = serviceAccountEmail ? ` (${serviceAccountEmail})` : '';
    return `Akses ditolak Google Sheets (403). Bagikan (Share) Google Spreadsheet Anda ke email Service Account${emailHint} dengan hak akses Editor, dan pastikan Google Sheets API sudah aktif di Google Cloud Console.`;
  }
  if (status === 404 || /not found/i.test(raw)) {
    return 'Google Spreadsheet tidak ditemukan (404). Periksa kembali GOOGLE_SPREADSHEET_ID.';
  }
  if (status === 401 || /invalid_grant|invalid jwt/i.test(raw)) {
    return 'Autentikasi Service Account gagal (401). Periksa kembali isi private_key dan client_email pada GOOGLE_SERVICE_ACCOUNT_JSON.';
  }
  return raw;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

interface SheetMetaEntry {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

async function fetchSpreadsheetMetaV4(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string
): Promise<{
  title: string;
  entries: SheetMetaEntry[];
  canonicalToActual: Map<string, SheetMetaEntry>;
}> {
  const res = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'properties.title,sheets.properties(sheetId,title,gridProperties)',
  });

  const entries: SheetMetaEntry[] = (res.data.sheets || [])
    .map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || '',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    }))
    .filter((s) => s.title !== '');

  const canonicalToActual = new Map<string, SheetMetaEntry>();
  for (const entry of entries) {
    canonicalToActual.set(entry.title.trim().toUpperCase(), entry);
  }

  return {
    title: res.data.properties?.title || SPREADSHEET_NAME,
    entries,
    canonicalToActual,
  };
}

async function ensureSheetExistsV4(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  canonicalName: string
): Promise<SheetMetaEntry> {
  const meta = await fetchSpreadsheetMetaV4(sheets, spreadsheetId);
  const existing = meta.canonicalToActual.get(canonicalName.toUpperCase());
  if (existing) return existing;

  const minCols = canonicalName === SHEET_NAMES.EVALUASI_PENGEMUDI ? 45 : 30;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          addSheet: {
            properties: {
              title: canonicalName,
              gridProperties: { rowCount: 1000, columnCount: minCols },
            },
          },
        },
      ],
    },
  });

  const headers = SHEET_HEADERS[canonicalName];
  if (headers) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${escapeSheetTitle(canonicalName)}!A1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [headers] },
    });
  }

  const refreshed = await fetchSpreadsheetMetaV4(sheets, spreadsheetId);
  const created = refreshed.canonicalToActual.get(canonicalName.toUpperCase());
  if (!created) {
    throw new Error(`Gagal membuat tab ${canonicalName} di Google Sheets.`);
  }
  return created;
}

/**
 * Append baris baru langsung ke tab Google Sheets menggunakan method resmi values.append (API v4).
 */
export async function appendRowToSheetV4(
  spreadsheetId: string,
  sheetName: string,
  rowValues: unknown[],
  options?: { allowSystemFormulas?: boolean }
): Promise<{ updatedRange: string; rowNumber: number | null }> {
  const canonical = String(sheetName || '').trim().toUpperCase();
  if (!isAllowedSheetName(canonical)) {
    throw new Error(`Nama tab "${sheetName}" tidak terdaftar dalam skema resmi KPM Trans.`);
  }
  if (!Array.isArray(rowValues) || rowValues.length === 0) {
    throw new Error('Data baris (values) wajib berupa array tidak kosong.');
  }

  const { sheets, serviceAccountEmail } = createSheetsClient();
  try {
    const entry = await ensureSheetExistsV4(sheets, spreadsheetId, canonical);
    const preparedRow = options?.allowSystemFormulas
      ? (rowValues as (string | number)[])
      : sanitizeRowValues(rowValues);

    const appendRes = await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${escapeSheetTitle(entry.title)}!A:A`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [preparedRow],
      },
    });

    const updatedRange = appendRes.data.updates?.updatedRange || '';
    const rowMatch = updatedRange.match(/![A-Z]+(\d+)/);
    const rowNumber = rowMatch ? parseInt(rowMatch[1], 10) : null;

    return { updatedRange, rowNumber };
  } catch (err) {
    throw new Error(formatGoogleSheetsError(err, serviceAccountEmail));
  }
}

async function getColumnAIdsV4(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  actualTitle: string
): Promise<{ existingIds: string[]; nextRow: number }> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${escapeSheetTitle(actualTitle)}!A:A`,
  });
  const colA = res.data.values || [];
  let lastFilled = 1;
  for (let i = 1; i < colA.length; i++) {
    const cell = colA[i]?.[0];
    if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
      lastFilled = i + 1;
    }
  }
  const existingIds = colA
    .slice(1)
    .map((r) => String(r?.[0] || '').trim())
    .filter(Boolean);
  return { existingIds, nextRow: lastFilled + 1 };
}

async function appendUserLogV4(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  actor: SheetActor,
  aktivitas: string,
  modul: string,
  idData: string,
  keterangan: string
): Promise<void> {
  try {
    const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.USER_LOG);
    const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
    const idLog = generateNextId(existingIds, 'LOG', 4);
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${escapeSheetTitle(entry.title)}!A:A`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [
          sanitizeRowValues([
            idLog,
            formatJakartaDateTime(),
            actor.email || '-',
            actor.name || 'Pengguna Portal',
            aktivitas,
            modul,
            idData,
            keterangan,
          ]),
        ],
      },
    });
  } catch {
    // Log aktivitas tidak boleh menggagalkan transaksi utama
  }
}

function parseRole(raw: string): RoleName {
  const upper = raw.trim().toUpperCase() as RoleName;
  return VALID_ROLE_NAMES.includes(upper) ? upper : 'VIEWER';
}

function parseAllowedTabs(raw: string, role: RoleName): PortalTabId[] {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed || trimmed === 'ALL' || role === 'SUPER_ADMIN') {
    return role === 'SUPER_ADMIN'
      ? [...VALID_TAB_IDS]
      : [...(ROLE_PRESETS[role]?.tabs || ['dashboard'])];
  }
  const tokens = raw
    .split(',')
    .map((s) => s.trim().toLowerCase() as PortalTabId)
    .filter((id) => VALID_TAB_IDS.includes(id));
  return tokens.length > 0
    ? Array.from(new Set(tokens))
    : [...(ROLE_PRESETS[role]?.tabs || ['dashboard'])];
}

/**
 * Membaca seluruh data 12 tab manajemen KPM Trans dari Google Sheets via API v4 resmi.
 */
export async function fetchPortalDataV4(spreadsheetId: string): Promise<PortalData> {
  const { sheets, serviceAccountEmail } = createSheetsClient();
  try {
    const meta = await fetchSpreadsheetMetaV4(sheets, spreadsheetId);
    const existingCanonical = new Set(meta.entries.map((s) => s.title.trim().toUpperCase()));
    const existingSheets = Array.from(existingCanonical);
    const missingSheets = REQUIRED_13_SHEETS.filter(
      (name) => !existingCanonical.has(name.toUpperCase())
    );

    const readableCanonical = [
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

    const readablePairs = readableCanonical
      .map((canonical) => ({
        canonical,
        actual: meta.canonicalToActual.get(canonical.toUpperCase()),
      }))
      .filter((p): p is { canonical: (typeof readableCanonical)[number]; actual: SheetMetaEntry } =>
        Boolean(p.actual)
      );

    const valueMap: Record<string, string[][]> = {};
    if (readablePairs.length > 0) {
      const batch = await sheets.spreadsheets.values.batchGet({
        spreadsheetId,
        ranges: readablePairs.map((p) => escapeSheetTitle(p.actual.title)),
      });

      (batch.data.valueRanges || []).forEach((vr, idx) => {
        const pair = readablePairs[idx];
        if (pair) {
          valueMap[pair.canonical] = (vr.values || []).map((row) =>
            row.map((cell) => String(cell ?? ''))
          );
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

    const kendaraan: VehicleRecord[] = getRows(SHEET_NAMES.MASTER_KENDARAAN).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idKendaraan: String(row[0] || '').trim(),
        noPolisi: String(row[1] || '').trim(),
        noBody: String(row[2] || '').trim(),
        merk: String(row[3] || '').trim(),
        tipe: String(row[4] || '').trim(),
        tahun: String(row[5] || '').trim(),
        noRangka: String(row[6] || '').trim(),
        kmTerakhir: parseNumericCell(row[7]),
        statusKendaraan: String(row[8] || 'AKTIF').trim().toUpperCase(),
        tanggalInput: String(row[9] || '').trim(),
        noMesin: String(row[10] || '').trim(),
        masaBerlakuStnk: String(row[11] || '').trim(),
        masaBerlakuKir: String(row[12] || '').trim(),
        masaBerlakuKp: String(row[13] || '').trim(),
      })
    );

    const supir: DriverRecord[] = getRows(SHEET_NAMES.MASTER_SUPIR).map(({ row, rowIndex }) => ({
      rowIndex,
      idSupir: String(row[0] || '').trim(),
      namaSupir: String(row[1] || '').trim(),
      noHp: String(row[2] || '').trim(),
      noSim: String(row[3] || '').trim(),
      jenisSim: String(row[4] || '').trim(),
      masaBerlakuSim: String(row[5] || '').trim(),
      alamat: String(row[6] || '').trim(),
      statusSupir: String(row[7] || 'AKTIF').trim().toUpperCase(),
      tanggalInput: String(row[8] || '').trim(),
      tanggalLahir: String(row[9] || '').trim(),
      mulaiBekerja: String(row[10] || '').trim(),
      fotoSim: String(row[11] || '').trim(),
      fotoKtp: String(row[12] || '').trim(),
      fotoProfil: String(row[13] || '').trim(),
    }));

    const perbaikan: RepairRecord[] = getRows(SHEET_NAMES.DATA_PERBAIKAN).map(
      ({ row, rowIndex }) => {
        const biayaSparepart = parseNumericCell(row[9]);
        const biayaJasa = parseNumericCell(row[10]);
        const parsedTotal = parseNumericCell(row[11]);
        return {
          rowIndex,
          idPerbaikan: String(row[0] || '').trim(),
          tanggalMasuk: String(row[1] || '').trim(),
          noBody: String(row[2] || '').trim(),
          kmKendaraan: parseNumericCell(row[3]),
          jenisPerbaikan: String(row[4] || '').trim(),
          keluhan: String(row[5] || '').trim(),
          kerusakan: String(row[6] || '').trim(),
          tindakan: String(row[7] || '').trim(),
          namaBengkel: String(row[8] || '').trim(),
          biayaSparepart,
          biayaJasa,
          totalBiaya: parsedTotal > 0 ? parsedTotal : biayaSparepart + biayaJasa,
          tanggalSelesai: String(row[12] || '').trim(),
          status: String(row[13] || 'PROSES').trim().toUpperCase(),
          linkDokumentasi: String(row[14] || '').trim(),
          keterangan: String(row[15] || '').trim(),
        };
      }
    );

    const kecelakaan: AccidentRecord[] = getRows(SHEET_NAMES.DATA_KECELAKAAN).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idKecelakaan: String(row[0] || '').trim(),
        tanggalKejadian: String(row[1] || '').trim(),
        noBody: String(row[2] || '').trim(),
        namaSupir: String(row[3] || '').trim(),
        lokasiKejadian: String(row[4] || '').trim(),
        kronologiKejadian: String(row[5] || '').trim(),
        jenisKecelakaan: String(row[6] || '').trim(),
        kerusakanKendaraan: String(row[7] || '').trim(),
        kerusakanPihakKetiga: String(row[8] || '').trim(),
        estimasiBiaya: parseNumericCell(row[9]),
        statusInvestigasi: String(row[10] || 'MENUNGGU INVESTIGASI').trim(),
        linkDokumentasi: String(row[11] || '').trim(),
        keterangan: String(row[12] || '').trim(),
      })
    );

    const investigasi: InvestigationRecord[] = getRows(SHEET_NAMES.INVESTIGASI).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idInvestigasi: String(row[0] || '').trim(),
        idKecelakaan: String(row[1] || '').trim(),
        tanggalInvestigasi: String(row[2] || '').trim(),
        petugasInvestigasi: String(row[3] || '').trim(),
        faktaKejadian: String(row[4] || '').trim(),
        buktiPendukung: String(row[5] || '').trim(),
        keteranganSupir: String(row[6] || '').trim(),
        keteranganSaksi: String(row[7] || '').trim(),
        hasilInvestigasi: String(row[8] || '').trim(),
        faktorPenyebab: String(row[9] || '').trim(),
        rekomendasi: String(row[10] || '').trim(),
        linkDokumen: String(row[11] || '').trim(),
      })
    );

    const tanggungJawab: ResponsibilityRecord[] = getRows(SHEET_NAMES.TANGGUNG_JAWAB).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idTanggungJawab: String(row[0] || '').trim(),
        idKecelakaan: String(row[1] || '').trim(),
        idSupir: String(row[2] || '').trim(),
        tanggalKeputusan: String(row[3] || '').trim(),
        hasilPenetapan: String(row[4] || '').trim(),
        pihakBertanggungJawab: String(row[5] || '').trim(),
        persentaseTanggungJawab: parseNumericCell(row[6]),
        nilaiTanggungJawab: parseNumericCell(row[7]),
        alasanPenetapan: String(row[8] || '').trim(),
        statusKesepakatan: String(row[9] || '').trim(),
        linkBeritaAcara: String(row[10] || '').trim(),
        keterangan: String(row[11] || '').trim(),
      })
    );

    const pembayaran: PaymentRecord[] = getRows(SHEET_NAMES.PEMBAYARAN).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idPembayaran: String(row[0] || '').trim(),
        idTanggungJawab: String(row[1] || '').trim(),
        tanggalPembayaran: String(row[2] || '').trim(),
        jumlahPembayaran: parseNumericCell(row[3]),
        metodePembayaran: String(row[4] || '').trim(),
        buktiPembayaran: String(row[5] || '').trim(),
        penerimaPembayaran: String(row[6] || '').trim(),
        sisaTanggungan: parseNumericCell(row[7]),
        keterangan: String(row[8] || '').trim(),
      })
    );

    const inspeksiMobil: VehicleInspectionRecord[] = getRows(SHEET_NAMES.INSPEKSI_MOBIL).map(
      ({ row, rowIndex }) => ({
        rowIndex,
        idInspeksi: String(row[0] || '').trim(),
        tanggal: String(row[1] || '').trim(),
        mingguKe: String(row[2] || '').trim(),
        noBody: String(row[3] || '').trim(),
        noPolisi: String(row[4] || '').trim(),
        kmKendaraan: parseNumericCell(row[5]),
        aspek: Array.from({ length: 9 }, (_, i) => String(row[6 + i] || 'BAIK').trim()),
        hasilAkhir: String(row[15] || 'LAIK OPERASIONAL').trim(),
        petugas: String(row[16] || '').trim(),
        keterangan: String(row[17] || '').trim(),
      })
    );

    const inspeksiPengemudi: DriverInspectionRecord[] = getRows(
      SHEET_NAMES.INSPEKSI_PENGEMUDI
    ).map(({ row, rowIndex }) => ({
      rowIndex,
      idInspeksi: String(row[0] || '').trim(),
      tanggal: String(row[1] || '').trim(),
      idSupir: String(row[2] || '').trim(),
      namaSupir: String(row[3] || '').trim(),
      parameter: Array.from({ length: 18 }, (_, i) => String(row[4 + i] || 'YA').trim()),
      totalSkor: parseNumericCell(row[22]),
      statusKelaikan: String(row[23] || 'SIAP OPERASIONAL').trim(),
      petugas: String(row[24] || '').trim(),
      keterangan: String(row[25] || '').trim(),
    }));

    const evaluasiPengemudi: DriverEvaluationRecord[] = getRows(
      SHEET_NAMES.EVALUASI_PENGEMUDI
    ).map(({ row, rowIndex }) => ({
      rowIndex,
      idEvaluasi: String(row[0] || '').trim(),
      tanggal: String(row[1] || '').trim(),
      idSupir: String(row[2] || '').trim(),
      namaSupir: String(row[3] || '').trim(),
      parameter: Array.from({ length: 31 }, (_, i) => String(row[4 + i] || 'YA').trim()),
      totalSkor: parseNumericCell(row[35]),
      persentase: parseNumericCell(row[36]),
      kategori: String(row[37] || 'BAIK').trim(),
      evaluator: String(row[38] || '').trim(),
      keterangan: String(row[39] || '').trim(),
    }));

    const userLog: UserLogRecord[] = getRows(SHEET_NAMES.USER_LOG).map(({ row, rowIndex }) => ({
      rowIndex,
      idLog: String(row[0] || '').trim(),
      tanggalAktivitas: String(row[1] || '').trim(),
      emailUser: String(row[2] || '').trim(),
      namaUser: String(row[3] || '').trim(),
      aktivitas: String(row[4] || '').trim(),
      modul: String(row[5] || '').trim(),
      idData: String(row[6] || '').trim(),
      keterangan: String(row[7] || '').trim(),
    }));

    const hakAkses: UserAccessRecord[] = getRows(SHEET_NAMES.HAK_AKSES).map(
      ({ row, rowIndex }) => {
        const role = parseRole(String(row[2] || 'VIEWER'));
        return {
          rowIndex,
          email: String(row[0] || '').trim().toLowerCase(),
          nama: String(row[1] || '').trim(),
          role,
          allowedTabs: parseAllowedTabs(String(row[3] || ''), role),
          status:
            String(row[4] || 'AKTIF').trim().toUpperCase() === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
          updatedAt: String(row[5] || '').trim(),
        };
      }
    );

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
  } catch (err) {
    throw new Error(formatGoogleSheetsError(err, serviceAccountEmail));
  }
}

async function deleteRowBySheetIdV4(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  sheetId: number,
  rowIndex: number
): Promise<void> {
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIndex - 1,
              endIndex: rowIndex,
            },
          },
        },
      ],
    },
  });
}

/**
 * Eksekusi seluruh mutasi portal secara langsung ke Google Sheets menggunakan Google Sheets API v4 (Service Account).
 */
export async function executeSheetsV4Action(
  spreadsheetId: string,
  action: string,
  rawPayload: unknown,
  rawActor?: Partial<SheetActor> | null
): Promise<{ result?: Record<string, unknown>; data: PortalData; spreadsheetId: string }> {
  if (!ALLOWED_SHEETS_V4_ACTIONS.has(action as never)) {
    throw new Error(`Aksi "${action}" tidak dikenali.`);
  }

  const actor: SheetActor = {
    email: String(rawActor?.email || 'operator@kpmtrans.local').trim(),
    name: String(rawActor?.name || 'Operator KPM Trans').trim(),
  };

  if (action === 'syncAll') {
    const data = await fetchPortalDataV4(spreadsheetId);
    return { data, spreadsheetId };
  }

  const { sheets, serviceAccountEmail } = createSheetsClient();
  const payload = (rawPayload && typeof rawPayload === 'object'
    ? rawPayload
    : {}) as Record<string, unknown>;

  try {
    let result: Record<string, unknown> | undefined;

    switch (action) {
      case 'setupDatabase': {
        const includeSeed = Boolean(payload.includeSeed);
        const meta = await fetchSpreadsheetMetaV4(sheets, spreadsheetId);
        const current = await fetchPortalDataV4(spreadsheetId);
        const allNeeded = [...REQUIRED_13_SHEETS, SHEET_NAMES.HAK_AKSES];

        const requests: sheets_v4.Schema$Request[] = [];
        const createdTabs: string[] = [];

        for (const name of allNeeded) {
          const existing = meta.canonicalToActual.get(name.toUpperCase());
          const minCols = name === SHEET_NAMES.EVALUASI_PENGEMUDI ? 45 : 30;
          if (!existing) {
            createdTabs.push(name);
            requests.push({
              addSheet: {
                properties: {
                  title: name,
                  gridProperties: { rowCount: 1000, columnCount: minCols },
                },
              },
            });
          } else if (existing.columnCount < minCols) {
            requests.push({
              updateSheetProperties: {
                properties: {
                  sheetId: existing.sheetId,
                  gridProperties: { columnCount: minCols },
                },
                fields: 'gridProperties.columnCount',
              },
            });
          }
        }

        if (requests.length > 0) {
          await sheets.spreadsheets.batchUpdate({
            spreadsheetId,
            requestBody: { requests },
          });
        }

        const updatedMeta = await fetchSpreadsheetMetaV4(sheets, spreadsheetId);
        const titleOf = (canonical: string) =>
          updatedMeta.canonicalToActual.get(canonical.toUpperCase())?.title || canonical;

        const batchData: sheets_v4.Schema$ValueRange[] = [
          {
            range: `${escapeSheetTitle(titleOf(SHEET_NAMES.DASHBOARD))}!A1`,
            values: DASHBOARD_FORMULA_ROWS,
          },
          {
            range: `${escapeSheetTitle(titleOf(SHEET_NAMES.KPI_VIEW))}!A1`,
            values: KPI_VIEW_FORMULA_ROWS,
          },
        ];

        for (const [sheetName, headers] of Object.entries(SHEET_HEADERS)) {
          batchData.push({
            range: `${escapeSheetTitle(titleOf(sheetName))}!A1`,
            values: [headers],
          });
        }

        const todayStr = formatJakartaDate();
        let seededVehicles = false;
        let seededDrivers = false;

        if (includeSeed && current.kendaraan.length === 0) {
          batchData.push({
            range: `${escapeSheetTitle(titleOf(SHEET_NAMES.MASTER_KENDARAAN))}!A2`,
            values: buildInitialVehicleRows(todayStr),
          });
          seededVehicles = true;
        }

        if (includeSeed && current.supir.length === 0) {
          batchData.push({
            range: `${escapeSheetTitle(titleOf(SHEET_NAMES.MASTER_SUPIR))}!A2`,
            values: buildInitialDriverRows(todayStr),
          });
          seededDrivers = true;
        }

        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: {
            valueInputOption: 'USER_ENTERED',
            data: batchData,
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'INISIALISASI DATABASE',
          'SISTEM',
          'SCHEMA-13',
          `Tab dibuat: ${createdTabs.length}, Seed Armada: ${seededVehicles ? 'Ya' : 'Tidak'}, Seed Supir: ${seededDrivers ? 'Ya' : 'Tidak'}`
        );

        result = { createdTabs, seededVehicles, seededDrivers };
        break;
      }

      case 'addPerbaikan': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.DATA_PERBAIKAN);
        const { existingIds, nextRow } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idPerbaikan = generateNextId(existingIds, 'PRB', 4);
        const noBody = String(payload.noBody || '').trim().toUpperCase();
        const kmKendaraan = parseNumericCell(payload.kmKendaraan);
        const biayaSparepart = parseNumericCell(payload.biayaSparepart);
        const biayaJasa = parseNumericCell(payload.biayaJasa);
        const status =
          String(payload.status || 'PROSES').trim().toUpperCase() === 'SELESAI'
            ? 'SELESAI'
            : 'PROSES';
        const tanggalSelesai = status === 'SELESAI' ? formatJakartaDate() : '';
        const totalFormula = `=IF(AND(J${nextRow}="",K${nextRow}=""),"",N(J${nextRow})+N(K${nextRow}))`;

        const row: (string | number)[] = [
          idPerbaikan,
          sanitizeSpreadsheetCell(payload.tanggalMasuk || formatJakartaDate()),
          sanitizeSpreadsheetCell(noBody),
          kmKendaraan,
          sanitizeSpreadsheetCell(payload.jenisPerbaikan),
          sanitizeSpreadsheetCell(payload.keluhan),
          sanitizeSpreadsheetCell(payload.kerusakan),
          sanitizeSpreadsheetCell(payload.tindakan),
          sanitizeSpreadsheetCell(payload.namaBengkel),
          biayaSparepart,
          biayaJasa,
          totalFormula,
          tanggalSelesai,
          status,
          sanitizeSpreadsheetCell(payload.linkDokumentasi),
          sanitizeSpreadsheetCell(payload.keterangan),
        ];

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: { values: [row] },
        });

        const current = await fetchPortalDataV4(spreadsheetId);
        const matchedVehicle = current.kendaraan.find(
          (v) => v.noBody.toUpperCase() === noBody
        );
        if (matchedVehicle) {
          const vehicleMeta = await ensureSheetExistsV4(
            sheets,
            spreadsheetId,
            SHEET_NAMES.MASTER_KENDARAAN
          );
          const newKm = Math.max(matchedVehicle.kmTerakhir, kmKendaraan);
          const newStatus = status === 'PROSES' ? 'PERBAIKAN' : matchedVehicle.statusKendaraan;
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${escapeSheetTitle(vehicleMeta.title)}!H${matchedVehicle.rowIndex}:I${matchedVehicle.rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [[newKm, newStatus]] },
          });
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'TAMBAH PERBAIKAN',
          'DATA_PERBAIKAN',
          idPerbaikan,
          `Unit ${noBody} (${String(payload.jenisPerbaikan || '')}) - Status: ${status}`
        );
        result = { id: idPerbaikan };
        break;
      }

      case 'updateStatusPerbaikan': {
        const idPerbaikan = String(payload.idPerbaikan || '').trim();
        const current = await fetchPortalDataV4(spreadsheetId);
        const repair = current.perbaikan.find((r) => r.idPerbaikan === idPerbaikan);
        if (!repair) throw new Error(`Data perbaikan ${idPerbaikan} tidak ditemukan.`);

        const repairMeta = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.DATA_PERBAIKAN
        );
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${escapeSheetTitle(repairMeta.title)}!M${repair.rowIndex}:N${repair.rowIndex}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [[formatJakartaDate(), 'SELESAI']] },
        });

        const matchedVehicle = current.kendaraan.find(
          (v) => v.noBody.toUpperCase() === repair.noBody.toUpperCase()
        );
        if (matchedVehicle) {
          const vehicleMeta = await ensureSheetExistsV4(
            sheets,
            spreadsheetId,
            SHEET_NAMES.MASTER_KENDARAAN
          );
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${escapeSheetTitle(vehicleMeta.title)}!I${matchedVehicle.rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [['AKTIF']] },
          });
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'SELESAIKAN PERBAIKAN',
          'DATA_PERBAIKAN',
          repair.idPerbaikan,
          `Perbaikan unit ${repair.noBody} selesai; status armada kembali AKTIF`
        );
        result = { id: repair.idPerbaikan };
        break;
      }

      case 'addKendaraan': {
        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.MASTER_KENDARAAN
        );
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idKendaraan = generateNextId(existingIds, 'KND', 3);
        const noPolisi = String(payload.noPolisi || '').trim().toUpperCase();
        const noBody = String(payload.noBody || '').trim().toUpperCase();
        const statusKendaraan =
          String(payload.statusKendaraan || 'AKTIF').trim().toUpperCase() === 'PERBAIKAN'
            ? 'PERBAIKAN'
            : 'AKTIF';

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idKendaraan,
                noPolisi,
                noBody,
                payload.merk,
                payload.tipe,
                payload.tahun,
                payload.noRangka,
                parseNumericCell(payload.kmTerakhir),
                statusKendaraan,
                formatJakartaDate(),
                String(payload.noMesin || '').trim(),
                String(payload.masaBerlakuStnk || '').trim(),
                String(payload.masaBerlakuKir || '').trim(),
                String(payload.masaBerlakuKp || '').trim(),
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'TAMBAH ARMADA',
          'MASTER_KENDARAAN',
          idKendaraan,
          `Unit ${noBody} (${noPolisi})`
        );
        result = { id: idKendaraan };
        break;
      }

      case 'updateKendaraan': {
        const idKendaraan = String(payload.idKendaraan || '').trim();
        const current = await fetchPortalDataV4(spreadsheetId);
        const vehicle = current.kendaraan.find((v) => v.idKendaraan === idKendaraan);
        if (!vehicle) throw new Error(`Kendaraan ${idKendaraan} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.MASTER_KENDARAAN
        );
        const noPolisi = String(payload.noPolisi || vehicle.noPolisi).trim().toUpperCase();
        const noBody = String(payload.noBody || vehicle.noBody).trim().toUpperCase();
        const statusKendaraan =
          String(payload.statusKendaraan || vehicle.statusKendaraan).trim().toUpperCase() ===
          'PERBAIKAN'
            ? 'PERBAIKAN'
            : 'AKTIF';

        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A${vehicle.rowIndex}:N${vehicle.rowIndex}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [
              sanitizeRowValues([
                vehicle.idKendaraan,
                noPolisi,
                noBody,
                payload.merk ?? vehicle.merk,
                payload.tipe ?? vehicle.tipe,
                payload.tahun ?? vehicle.tahun,
                payload.noRangka ?? vehicle.noRangka,
                parseNumericCell(payload.kmTerakhir ?? vehicle.kmTerakhir),
                statusKendaraan,
                vehicle.tanggalInput || formatJakartaDate(),
                String(payload.noMesin ?? vehicle.noMesin ?? '').trim(),
                String(payload.masaBerlakuStnk ?? vehicle.masaBerlakuStnk ?? '').trim(),
                String(payload.masaBerlakuKir ?? vehicle.masaBerlakuKir ?? '').trim(),
                String(payload.masaBerlakuKp ?? vehicle.masaBerlakuKp ?? '').trim(),
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'UBAH ARMADA',
          'MASTER_KENDARAAN',
          vehicle.idKendaraan,
          `Data unit ${noBody} (${noPolisi}) diperbarui`
        );
        result = { id: vehicle.idKendaraan };
        break;
      }

      case 'deleteKendaraan': {
        const idKendaraan = String(payload.idKendaraan || '').trim();
        const current = await fetchPortalDataV4(spreadsheetId);
        const vehicle = current.kendaraan.find((v) => v.idKendaraan === idKendaraan);
        if (!vehicle) throw new Error(`Kendaraan ${idKendaraan} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.MASTER_KENDARAAN
        );
        await deleteRowBySheetIdV4(sheets, spreadsheetId, entry.sheetId, vehicle.rowIndex);
        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'HAPUS ARMADA',
          'MASTER_KENDARAAN',
          vehicle.idKendaraan,
          `Unit ${vehicle.noBody} (${vehicle.noPolisi}) dihapus`
        );
        result = { id: vehicle.idKendaraan };
        break;
      }

      case 'updateVehicleStatus': {
        const idKendaraan = String(payload.idKendaraan || '').trim();
        const newStatus =
          String(payload.newStatus || 'AKTIF').trim().toUpperCase() === 'PERBAIKAN'
            ? 'PERBAIKAN'
            : 'AKTIF';
        const current = await fetchPortalDataV4(spreadsheetId);
        const vehicle = current.kendaraan.find((v) => v.idKendaraan === idKendaraan);
        if (!vehicle) throw new Error(`Kendaraan ${idKendaraan} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.MASTER_KENDARAAN
        );
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!I${vehicle.rowIndex}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [[newStatus]] },
        });
        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'UBAH STATUS ARMADA',
          'MASTER_KENDARAAN',
          vehicle.idKendaraan,
          `Status ${vehicle.noBody} diubah menjadi ${newStatus}`
        );
        result = { id: vehicle.idKendaraan, status: newStatus };
        break;
      }

      case 'addSupir': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.MASTER_SUPIR);
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idSupir = generateNextId(existingIds, 'SPR', 3);
        const statusSupir =
          String(payload.statusSupir || 'AKTIF').trim().toUpperCase() === 'NONAKTIF'
            ? 'NONAKTIF'
            : 'AKTIF';

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idSupir,
                payload.namaSupir,
                payload.noHp,
                payload.noSim,
                payload.jenisSim,
                payload.masaBerlakuSim,
                payload.alamat,
                statusSupir,
                formatJakartaDate(),
                payload.tanggalLahir || '',
                payload.mulaiBekerja || '',
                payload.fotoSim || '',
                payload.fotoKtp || '',
                payload.fotoProfil || '',
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'TAMBAH SUPIR',
          'MASTER_SUPIR',
          idSupir,
          `Supir ${String(payload.namaSupir || '')}`
        );
        result = { id: idSupir };
        break;
      }

      case 'updateSupir': {
        const idSupir = String(payload.idSupir || '').trim();
        const current = await fetchPortalDataV4(spreadsheetId);
        const driver = current.supir.find((d) => d.idSupir === idSupir);
        if (!driver) throw new Error(`Supir ${idSupir} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.MASTER_SUPIR);
        const statusSupir =
          String(payload.statusSupir || driver.statusSupir).trim().toUpperCase() === 'NONAKTIF'
            ? 'NONAKTIF'
            : 'AKTIF';

        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A${driver.rowIndex}:N${driver.rowIndex}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [
              sanitizeRowValues([
                driver.idSupir,
                payload.namaSupir ?? driver.namaSupir,
                payload.noHp ?? driver.noHp,
                payload.noSim ?? driver.noSim,
                payload.jenisSim ?? driver.jenisSim,
                payload.masaBerlakuSim ?? driver.masaBerlakuSim,
                payload.alamat ?? driver.alamat,
                statusSupir,
                driver.tanggalInput || formatJakartaDate(),
                payload.tanggalLahir ?? driver.tanggalLahir ?? '',
                payload.mulaiBekerja ?? driver.mulaiBekerja ?? '',
                payload.fotoSim ?? driver.fotoSim ?? '',
                payload.fotoKtp ?? driver.fotoKtp ?? '',
                payload.fotoProfil ?? driver.fotoProfil ?? '',
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'UBAH SUPIR',
          'MASTER_SUPIR',
          driver.idSupir,
          `Data supir ${String(payload.namaSupir || driver.namaSupir)} diperbarui`
        );
        result = { id: driver.idSupir };
        break;
      }

      case 'deleteSupir': {
        const idSupir = String(payload.idSupir || '').trim();
        const current = await fetchPortalDataV4(spreadsheetId);
        const driver = current.supir.find((d) => d.idSupir === idSupir);
        if (!driver) throw new Error(`Supir ${idSupir} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.MASTER_SUPIR);
        await deleteRowBySheetIdV4(sheets, spreadsheetId, entry.sheetId, driver.rowIndex);
        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'HAPUS SUPIR',
          'MASTER_SUPIR',
          driver.idSupir,
          `Supir ${driver.namaSupir} dihapus`
        );
        result = { id: driver.idSupir };
        break;
      }

      case 'updateSupirStatus': {
        const idSupir = String(payload.idSupir || '').trim();
        const newStatus =
          String(payload.newStatus || 'AKTIF').trim().toUpperCase() === 'NONAKTIF'
            ? 'NONAKTIF'
            : 'AKTIF';
        const current = await fetchPortalDataV4(spreadsheetId);
        const driver = current.supir.find((d) => d.idSupir === idSupir);
        if (!driver) throw new Error(`Supir ${idSupir} tidak ditemukan.`);

        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.MASTER_SUPIR);
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!H${driver.rowIndex}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [[newStatus]] },
        });
        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'UBAH STATUS SUPIR',
          'MASTER_SUPIR',
          driver.idSupir,
          `Status ${driver.namaSupir} diubah menjadi ${newStatus}`
        );
        result = { id: driver.idSupir, status: newStatus };
        break;
      }

      case 'addInspeksiMobil': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.INSPEKSI_MOBIL);
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idInspeksi = generateNextId(existingIds, 'INM', 4);
        const current = await fetchPortalDataV4(spreadsheetId);
        const noBody = String(payload.noBody || '').trim().toUpperCase();
        const kmKendaraan = parseNumericCell(payload.kmKendaraan);
        const matchedVehicle = current.kendaraan.find((v) => v.noBody.toUpperCase() === noBody);
        const aspekRaw = Array.isArray(payload.aspek) ? payload.aspek : [];
        const aspek = Array.from({ length: 9 }, (_, i) =>
          String(aspekRaw[i] || 'BAIK').trim().toUpperCase() === 'PERLU PERBAIKAN'
            ? 'PERLU PERBAIKAN'
            : 'BAIK'
        );
        const hasIssue = aspek.some((a) => a === 'PERLU PERBAIKAN');
        const hasilAkhir = hasIssue ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL';

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idInspeksi,
                payload.tanggal || formatJakartaDate(),
                payload.mingguKe,
                noBody,
                matchedVehicle?.noPolisi || '-',
                kmKendaraan,
                ...aspek,
                hasilAkhir,
                payload.petugas || actor.name,
                payload.keterangan,
              ]),
            ],
          },
        });

        if (matchedVehicle) {
          const vehicleMeta = await ensureSheetExistsV4(
            sheets,
            spreadsheetId,
            SHEET_NAMES.MASTER_KENDARAAN
          );
          const newKm = Math.max(matchedVehicle.kmTerakhir, kmKendaraan);
          const newStatus = hasIssue ? 'PERBAIKAN' : matchedVehicle.statusKendaraan;
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${escapeSheetTitle(vehicleMeta.title)}!H${matchedVehicle.rowIndex}:I${matchedVehicle.rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [[newKm, newStatus]] },
          });
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'INSPEKSI MOBIL',
          'INSPEKSI_MOBIL',
          idInspeksi,
          `Unit ${noBody} - Hasil: ${hasilAkhir}`
        );
        result = { id: idInspeksi, hasilAkhir };
        break;
      }

      case 'addInspeksiPengemudi': {
        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.INSPEKSI_PENGEMUDI
        );
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idInspeksi = generateNextId(existingIds, 'INP', 4);
        const paramRaw = Array.isArray(payload.parameter) ? payload.parameter : [];
        const parameter = Array.from({ length: 18 }, (_, i) =>
          String(paramRaw[i] || 'YA').trim().toUpperCase() === 'TIDAK' ? 'TIDAK' : 'YA'
        );
        const totalSkor = parameter.filter((p) => p === 'YA').length;
        const statusKelaikan =
          totalSkor === 18
            ? 'SIAP OPERASIONAL'
            : totalSkor >= 15
            ? 'CATATAN RINGAN'
            : 'PERLU PEMERIKSAAN';

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idInspeksi,
                payload.tanggal || formatJakartaDate(),
                payload.idSupir,
                payload.namaSupir,
                ...parameter,
                totalSkor,
                statusKelaikan,
                payload.petugas || actor.name,
                payload.keterangan,
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'INSPEKSI PENGEMUDI',
          'INSPEKSI_PENGEMUDI',
          idInspeksi,
          `${String(payload.namaSupir || '')} - Skor ${totalSkor}/18 (${statusKelaikan})`
        );
        result = { id: idInspeksi, totalSkor, statusKelaikan };
        break;
      }

      case 'addEvaluasiPengemudi': {
        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.EVALUASI_PENGEMUDI
        );
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idEvaluasi = generateNextId(existingIds, 'EVP', 4);
        const paramRaw = Array.isArray(payload.parameter) ? payload.parameter : [];
        const parameter = Array.from({ length: 31 }, (_, i) =>
          String(paramRaw[i] || 'YA').trim().toUpperCase() === 'TIDAK' ? 'TIDAK' : 'YA'
        );
        const totalSkor = parameter.filter((p) => p === 'YA').length;
        const persentase = Math.round((totalSkor / 31) * 100);
        const kategori =
          persentase >= 90 ? 'SANGAT BAIK' : persentase >= 75 ? 'BAIK' : 'PERLU PEMBINAAN';

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idEvaluasi,
                payload.tanggal || formatJakartaDate(),
                payload.idSupir,
                payload.namaSupir,
                ...parameter,
                totalSkor,
                persentase,
                kategori,
                payload.evaluator || actor.name,
                payload.keterangan,
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'EVALUASI PENGEMUDI',
          'EVALUASI_PENGEMUDI',
          idEvaluasi,
          `${String(payload.namaSupir || '')} - Skor ${totalSkor}/31 (${persentase}% - ${kategori})`
        );
        result = { id: idEvaluasi, totalSkor, persentase, kategori };
        break;
      }

      case 'addKecelakaan': {
        const entry = await ensureSheetExistsV4(
          sheets,
          spreadsheetId,
          SHEET_NAMES.DATA_KECELAKAAN
        );
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idKecelakaan = generateNextId(existingIds, 'KCL', 4);

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idKecelakaan,
                payload.tanggalKejadian || formatJakartaDate(),
                String(payload.noBody || '').trim().toUpperCase(),
                payload.namaSupir,
                payload.lokasiKejadian,
                payload.kronologiKejadian,
                payload.jenisKecelakaan,
                payload.kerusakanKendaraan,
                payload.kerusakanPihakKetiga,
                parseNumericCell(payload.estimasiBiaya),
                payload.statusInvestigasi || 'MENUNGGU INVESTIGASI',
                payload.linkDokumentasi,
                payload.keterangan,
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'LAPOR KECELAKAAN',
          'DATA_KECELAKAAN',
          idKecelakaan,
          `Unit ${String(payload.noBody || '')} di ${String(payload.lokasiKejadian || '')}`
        );
        result = { id: idKecelakaan };
        break;
      }

      case 'addInvestigasi': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.INVESTIGASI);
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idInvestigasi = generateNextId(existingIds, 'INV', 4);
        const idKecelakaan = String(payload.idKecelakaan || '').trim();

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idInvestigasi,
                idKecelakaan,
                payload.tanggalInvestigasi || formatJakartaDate(),
                payload.petugasInvestigasi || actor.name,
                payload.faktaKejadian,
                payload.buktiPendukung,
                payload.keteranganSupir,
                payload.keteranganSaksi,
                payload.hasilInvestigasi,
                payload.faktorPenyebab,
                payload.rekomendasi,
                payload.linkDokumen,
              ]),
            ],
          },
        });

        const current = await fetchPortalDataV4(spreadsheetId);
        const acc = current.kecelakaan.find((k) => k.idKecelakaan === idKecelakaan);
        if (acc) {
          const accMeta = await ensureSheetExistsV4(
            sheets,
            spreadsheetId,
            SHEET_NAMES.DATA_KECELAKAAN
          );
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${escapeSheetTitle(accMeta.title)}!K${acc.rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [['SELESAI INVESTIGASI']] },
          });
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'TAMBAH INVESTIGASI',
          'INVESTIGASI',
          idInvestigasi,
          `Investigasi untuk ${idKecelakaan}`
        );
        result = { id: idInvestigasi };
        break;
      }

      case 'addTanggungJawab': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.TANGGUNG_JAWAB);
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idTanggungJawab = generateNextId(existingIds, 'TJ', 4);
        const nilai = parseNumericCell(payload.nilaiTanggungJawab);

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idTanggungJawab,
                payload.idKecelakaan,
                payload.idSupir,
                payload.tanggalKeputusan || formatJakartaDate(),
                payload.hasilPenetapan,
                payload.pihakBertanggungJawab,
                parseNumericCell(payload.persentaseTanggungJawab),
                nilai,
                payload.alasanPenetapan,
                payload.statusKesepakatan,
                payload.linkBeritaAcara,
                payload.keterangan,
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'TETAPKAN TANGGUNG JAWAB',
          'TANGGUNG_JAWAB',
          idTanggungJawab,
          `${String(payload.idKecelakaan || '')} - Nilai ${formatRupiah(nilai)}`
        );
        result = { id: idTanggungJawab };
        break;
      }

      case 'addPembayaran': {
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.PEMBAYARAN);
        const { existingIds } = await getColumnAIdsV4(sheets, spreadsheetId, entry.title);
        const idPembayaran = generateNextId(existingIds, 'BYR', 4);
        const idTanggungJawab = String(payload.idTanggungJawab || '').trim();
        const jumlahPembayaran = parseNumericCell(payload.jumlahPembayaran);

        const current = await fetchPortalDataV4(spreadsheetId);
        const tj = current.tanggungJawab.find((t) => t.idTanggungJawab === idTanggungJawab);
        const totalTanggungan = tj ? tj.nilaiTanggungJawab : 0;
        const previousPaid = current.pembayaran
          .filter((p) => p.idTanggungJawab === idTanggungJawab)
          .reduce((sum, p) => sum + p.jumlahPembayaran, 0);
        const sisaTanggungan = Math.max(0, totalTanggungan - (previousPaid + jumlahPembayaran));

        await sheets.spreadsheets.values.append({
          spreadsheetId,
          range: `${escapeSheetTitle(entry.title)}!A:A`,
          valueInputOption: 'USER_ENTERED',
          insertDataOption: 'INSERT_ROWS',
          requestBody: {
            values: [
              sanitizeRowValues([
                idPembayaran,
                idTanggungJawab,
                payload.tanggalPembayaran || formatJakartaDate(),
                jumlahPembayaran,
                payload.metodePembayaran,
                payload.buktiPembayaran,
                payload.penerimaPembayaran,
                sisaTanggungan,
                payload.keterangan,
              ]),
            ],
          },
        });

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'CATAT PEMBAYARAN TJ',
          'PEMBAYARAN',
          idPembayaran,
          `${idTanggungJawab} bayar ${formatRupiah(jumlahPembayaran)}, sisa ${formatRupiah(sisaTanggungan)}`
        );
        result = { id: idPembayaran, sisaTanggungan };
        break;
      }

      case 'saveAccessControl': {
        // Hanya simpan metadata peran akun (JANGAN PERNAH simpan kata sandi di Google Sheets)
        const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.HAK_AKSES);
        const current = await fetchPortalDataV4(spreadsheetId);
        const email = String(payload.email || '').trim().toLowerCase();
        const previousEmail = String(payload.previousEmail || '').trim().toLowerCase();
        if (!email) throw new Error('Email akun wajib diisi.');

        const existing = current.hakAkses.find(
          (a) => a.email === (previousEmail || email) || a.email === email
        );
        const role = parseRole(String(payload.role || 'VIEWER'));
        const allowedTabs = Array.isArray(payload.allowedTabs)
          ? payload.allowedTabs.map((t) => String(t).trim().toLowerCase()).join(',')
          : ROLE_PRESETS[role].tabs.join(',');
        const status =
          String(payload.status || 'AKTIF').trim().toUpperCase() === 'NONAKTIF'
            ? 'NONAKTIF'
            : 'AKTIF';

        const rowValues = sanitizeRowValues([
          email,
          String(payload.nama || email).trim(),
          role,
          allowedTabs,
          status,
          formatJakartaDateTime(),
        ]);

        if (existing) {
          await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${escapeSheetTitle(entry.title)}!A${existing.rowIndex}:F${existing.rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values: [rowValues] },
          });
        } else {
          await sheets.spreadsheets.values.append({
            spreadsheetId,
            range: `${escapeSheetTitle(entry.title)}!A:A`,
            valueInputOption: 'USER_ENTERED',
            insertDataOption: 'INSERT_ROWS',
            requestBody: { values: [rowValues] },
          });
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          existing ? 'UBAH HAK AKSES' : 'TAMBAH HAK AKSES',
          'HAK_AKSES',
          email,
          `Role ${role} - Status ${status}`
        );
        result = { email };
        break;
      }

      case 'deleteAccessControl': {
        const targetEmail = String(payload.email || '').trim().toLowerCase();
        const current = await fetchPortalDataV4(spreadsheetId);
        const existing = current.hakAkses.find((a) => a.email === targetEmail);
        if (existing) {
          const entry = await ensureSheetExistsV4(sheets, spreadsheetId, SHEET_NAMES.HAK_AKSES);
          await deleteRowBySheetIdV4(sheets, spreadsheetId, entry.sheetId, existing.rowIndex);
          await appendUserLogV4(
            sheets,
            spreadsheetId,
            actor,
            'HAPUS HAK AKSES',
            'HAK_AKSES',
            targetEmail,
            `Metadata akun ${targetEmail} dihapus dari HAK_AKSES`
          );
        }
        result = { email: targetEmail };
        break;
      }

      case 'importBackupJson': {
        const tabs =
          payload.tabs && typeof payload.tabs === 'object'
            ? (payload.tabs as Record<string, unknown[][]>)
            : {};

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
          const rows = tabs[tabName];
          if (!Array.isArray(rows)) continue;

          const entry = await ensureSheetExistsV4(sheets, spreadsheetId, tabName);
          const clearEndRow = Math.max(entry.rowCount, 2);
          await sheets.spreadsheets.values.clear({
            spreadsheetId,
            range: `${escapeSheetTitle(entry.title)}!2:${clearEndRow}`,
          });

          const validRows = rows.filter((r) => Array.isArray(r) && r.length > 0);
          if (validRows.length > 0) {
            const preparedRows = validRows.map((rawRow, idx) => {
              const sanitized = sanitizeRowValues(rawRow);
              if (tabName === SHEET_NAMES.DATA_PERBAIKAN) {
                const rowNum = idx + 2;
                while (sanitized.length < 16) sanitized.push('');
                sanitized[11] = `=IF(AND(J${rowNum}="",K${rowNum}=""),"",N(J${rowNum})+N(K${rowNum}))`;
              }
              return sanitized;
            });

            await sheets.spreadsheets.values.update({
              spreadsheetId,
              range: `${escapeSheetTitle(entry.title)}!A2`,
              valueInputOption: 'USER_ENTERED',
              requestBody: { values: preparedRows },
            });
          }
          restoredTabsCount++;
        }

        await appendUserLogV4(
          sheets,
          spreadsheetId,
          actor,
          'PEMULIHAN BACKUP',
          'BACKUP_RESTORE',
          'RESTORE',
          `Memulihkan ${restoredTabsCount} tab database via Google Sheets API v4`
        );
        result = { restoredTabsCount };
        break;
      }
    }

    const updatedData = await fetchPortalDataV4(spreadsheetId);
    return { result, data: updatedData, spreadsheetId };
  } catch (err) {
    throw new Error(formatGoogleSheetsError(err, serviceAccountEmail));
  }
}
