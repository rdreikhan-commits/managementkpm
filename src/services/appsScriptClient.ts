import {
  ALL_PORTAL_TABS,
  REQUIRED_13_SHEETS,
  ROLE_PRESETS,
  SPREADSHEET_NAME,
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
import { formatJakartaDateTime, parseNumericCell } from './sheetsApi';

export const APPS_SCRIPT_URL_STORAGE_KEY = 'kpm_apps_script_url_v1';
export const SYNC_TOKEN_SESSION_KEY = 'kpm_apps_script_token_v1';

const VALID_ROLE_NAMES = Object.keys(ROLE_PRESETS) as RoleName[];
const VALID_TAB_IDS = ALL_PORTAL_TABS.map((t) => t.id);

export type AppsScriptAction =
  | 'syncAll'
  | 'setupDatabase'
  | 'addPerbaikan'
  | 'updateStatusPerbaikan'
  | 'addKendaraan'
  | 'updateKendaraan'
  | 'deleteKendaraan'
  | 'updateVehicleStatus'
  | 'addSupir'
  | 'updateSupir'
  | 'deleteSupir'
  | 'updateSupirStatus'
  | 'addKecelakaan'
  | 'addInvestigasi'
  | 'addTanggungJawab'
  | 'addPembayaran'
  | 'addInspeksiMobil'
  | 'addInspeksiPengemudi'
  | 'addEvaluasiPengemudi'
  | 'saveAccessControl'
  | 'deleteAccessControl'
  | 'importBackupJson';

export interface AppsScriptActor {
  email: string;
  name: string;
}

export interface AppsScriptUrlValidation {
  valid: boolean;
  url: string;
  error?: string;
}

/**
 * Validasi ketat URL Web App Google Apps Script agar hanya mengizinkan endpoint HTTPS resmi /exec.
 */
export function validateAppsScriptUrl(raw: string): AppsScriptUrlValidation {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { valid: false, url: '', error: 'URL Web App Apps Script wajib diisi.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: trimmed,
      error: 'Format URL tidak valid. Gunakan URL deployment https://script.google.com/macros/s/.../exec',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: trimmed,
      error: 'URL Web App harus menggunakan HTTPS (https://script.google.com/...).',
    };
  }

  if (parsed.hostname !== 'script.google.com') {
    return {
      valid: false,
      url: trimmed,
      error: 'Domain harus script.google.com (URL Web App resmi Google Apps Script).',
    };
  }

  const path = parsed.pathname;
  if (/\/dev\/?$/i.test(path)) {
    return {
      valid: false,
      url: trimmed,
      error: 'Gunakan URL deployment /exec (bukan /dev) agar bisa diakses dari luar akun editor.',
    };
  }

  const isExecPath =
    /^\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(path) ||
    /^\/a\/(?:macros\/)?[^/]+\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(path);

  if (!isExecPath) {
    return {
      valid: false,
      url: trimmed,
      error: 'Path URL harus berbentuk /macros/s/<ID>/exec dari hasil Deploy Web App.',
    };
  }

  const normalized = `${parsed.origin}${path.replace(/\/$/, '')}`;
  return { valid: true, url: normalized };
}

export function getConfiguredAppsScriptUrl(): string {
  try {
    const saved = localStorage.getItem(APPS_SCRIPT_URL_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore storage errors
  }
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_APPS_SCRIPT_URL || '').trim()
      : '';
  return envUrl;
}

export function saveAppsScriptUrl(url: string): void {
  try {
    if (url.trim()) {
      localStorage.setItem(APPS_SCRIPT_URL_STORAGE_KEY, url.trim());
    } else {
      localStorage.removeItem(APPS_SCRIPT_URL_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAppsScriptUrl(): void {
  try {
    localStorage.removeItem(APPS_SCRIPT_URL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getSessionSyncToken(): string {
  try {
    const saved = sessionStorage.getItem(SYNC_TOKEN_SESSION_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore storage errors
  }
  const envToken =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_SYNC_TOKEN || '').trim()
      : '';
  return envToken;
}

export function saveSessionSyncToken(token: string): void {
  try {
    if (token.trim()) {
      sessionStorage.setItem(SYNC_TOKEN_SESSION_KEY, token.trim());
    } else {
      sessionStorage.removeItem(SYNC_TOKEN_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

function asCell(row: unknown[], index: number): string {
  return String(row[index] ?? '').trim();
}

function asRows(val: unknown): unknown[][] {
  return Array.isArray(val) ? val.filter((r): r is unknown[] => Array.isArray(r)) : [];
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
  return tokens.length > 0 ? Array.from(new Set(tokens)) : [...(ROLE_PRESETS[role]?.tabs || ['dashboard'])];
}

export interface RawAppsScriptData {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  existingSheets?: string[];
  missingSheets?: string[];
  syncedAt?: string;
  kendaraan?: unknown;
  supir?: unknown;
  perbaikan?: unknown;
  kecelakaan?: unknown;
  investigasi?: unknown;
  tanggungJawab?: unknown;
  pembayaran?: unknown;
  inspeksiMobil?: unknown;
  inspeksiPengemudi?: unknown;
  evaluasiPengemudi?: unknown;
  userLog?: unknown;
  hakAkses?: unknown;
}

/**
 * Mengonversi respons array 2D dari Apps Script `getPortalData()` menjadi objek PortalData bertipe.
 */
export function mapAppsScriptResponseToPortalData(rawPayload: unknown): PortalData {
  if (!rawPayload || typeof rawPayload !== 'object') {
    throw new Error('Data dari Google Sheets tidak valid.');
  }
  const raw = rawPayload as RawAppsScriptData;

  const kendaraan: VehicleRecord[] = asRows(raw.kendaraan).map((r, idx) => ({
    rowIndex: idx + 2,
    idKendaraan: asCell(r, 0),
    noPolisi: asCell(r, 1),
    noBody: asCell(r, 2),
    merk: asCell(r, 3),
    tipe: asCell(r, 4),
    tahun: asCell(r, 5),
    noRangka: asCell(r, 6),
    kmTerakhir: parseNumericCell(r[7]),
    statusKendaraan: asCell(r, 8) || 'AKTIF',
    tanggalInput: asCell(r, 9),
    noMesin: asCell(r, 10),
    masaBerlakuStnk: asCell(r, 11),
    masaBerlakuKir: asCell(r, 12),
    masaBerlakuKp: asCell(r, 13),
  }));

  const supir: DriverRecord[] = asRows(raw.supir).map((r, idx) => ({
    rowIndex: idx + 2,
    idSupir: asCell(r, 0),
    namaSupir: asCell(r, 1),
    noHp: asCell(r, 2),
    noSim: asCell(r, 3),
    jenisSim: asCell(r, 4),
    masaBerlakuSim: asCell(r, 5),
    alamat: asCell(r, 6),
    statusSupir: asCell(r, 7) || 'AKTIF',
    tanggalInput: asCell(r, 8),
    tanggalLahir: asCell(r, 9),
    mulaiBekerja: asCell(r, 10),
    fotoSim: asCell(r, 11),
    fotoKtp: asCell(r, 12),
    fotoProfil: asCell(r, 13),
  }));

  const perbaikan: RepairRecord[] = asRows(raw.perbaikan).map((r, idx) => {
    const biayaSparepart = parseNumericCell(r[9]);
    const biayaJasa = parseNumericCell(r[10]);
    const parsedTotal = parseNumericCell(r[11]);
    return {
      rowIndex: idx + 2,
      idPerbaikan: asCell(r, 0),
      tanggalMasuk: asCell(r, 1),
      noBody: asCell(r, 2),
      kmKendaraan: parseNumericCell(r[3]),
      jenisPerbaikan: asCell(r, 4),
      keluhan: asCell(r, 5),
      kerusakan: asCell(r, 6),
      tindakan: asCell(r, 7),
      namaBengkel: asCell(r, 8),
      biayaSparepart,
      biayaJasa,
      totalBiaya: parsedTotal > 0 ? parsedTotal : biayaSparepart + biayaJasa,
      tanggalSelesai: asCell(r, 12),
      status: asCell(r, 13) || 'PROSES',
      linkDokumentasi: asCell(r, 14),
      keterangan: asCell(r, 15),
    };
  });

  const kecelakaan: AccidentRecord[] = asRows(raw.kecelakaan).map((r, idx) => ({
    rowIndex: idx + 2,
    idKecelakaan: asCell(r, 0),
    tanggalKejadian: asCell(r, 1),
    noBody: asCell(r, 2),
    namaSupir: asCell(r, 3),
    lokasiKejadian: asCell(r, 4),
    kronologiKejadian: asCell(r, 5),
    jenisKecelakaan: asCell(r, 6),
    kerusakanKendaraan: asCell(r, 7),
    kerusakanPihakKetiga: asCell(r, 8),
    estimasiBiaya: parseNumericCell(r[9]),
    statusInvestigasi: asCell(r, 10) || 'MENUNGGU INVESTIGASI',
    linkDokumentasi: asCell(r, 11),
    keterangan: asCell(r, 12),
  }));

  const investigasi: InvestigationRecord[] = asRows(raw.investigasi).map((r, idx) => ({
    rowIndex: idx + 2,
    idInvestigasi: asCell(r, 0),
    idKecelakaan: asCell(r, 1),
    tanggalInvestigasi: asCell(r, 2),
    petugasInvestigasi: asCell(r, 3),
    faktaKejadian: asCell(r, 4),
    buktiPendukung: asCell(r, 5),
    keteranganSupir: asCell(r, 6),
    keteranganSaksi: asCell(r, 7),
    hasilInvestigasi: asCell(r, 8),
    faktorPenyebab: asCell(r, 9),
    rekomendasi: asCell(r, 10),
    linkDokumen: asCell(r, 11),
  }));

  const tanggungJawab: ResponsibilityRecord[] = asRows(raw.tanggungJawab).map((r, idx) => ({
    rowIndex: idx + 2,
    idTanggungJawab: asCell(r, 0),
    idKecelakaan: asCell(r, 1),
    idSupir: asCell(r, 2),
    tanggalKeputusan: asCell(r, 3),
    hasilPenetapan: asCell(r, 4),
    pihakBertanggungJawab: asCell(r, 5),
    persentaseTanggungJawab: parseNumericCell(r[6]),
    nilaiTanggungJawab: parseNumericCell(r[7]),
    alasanPenetapan: asCell(r, 8),
    statusKesepakatan: asCell(r, 9),
    linkBeritaAcara: asCell(r, 10),
    keterangan: asCell(r, 11),
  }));

  const pembayaran: PaymentRecord[] = asRows(raw.pembayaran).map((r, idx) => ({
    rowIndex: idx + 2,
    idPembayaran: asCell(r, 0),
    idTanggungJawab: asCell(r, 1),
    tanggalPembayaran: asCell(r, 2),
    jumlahPembayaran: parseNumericCell(r[3]),
    metodePembayaran: asCell(r, 4),
    buktiPembayaran: asCell(r, 5),
    penerimaPembayaran: asCell(r, 6),
    sisaTanggungan: parseNumericCell(r[7]),
    keterangan: asCell(r, 8),
  }));

  const inspeksiMobil: VehicleInspectionRecord[] = asRows(raw.inspeksiMobil).map((r, idx) => ({
    rowIndex: idx + 2,
    idInspeksi: asCell(r, 0),
    tanggal: asCell(r, 1),
    mingguKe: asCell(r, 2),
    noBody: asCell(r, 3),
    noPolisi: asCell(r, 4),
    kmKendaraan: parseNumericCell(r[5]),
    aspek: Array.from({ length: 9 }, (_, i) => asCell(r, 6 + i) || 'BAIK'),
    hasilAkhir: asCell(r, 15) || 'LAIK OPERASIONAL',
    petugas: asCell(r, 16),
    keterangan: asCell(r, 17),
  }));

  const inspeksiPengemudi: DriverInspectionRecord[] = asRows(raw.inspeksiPengemudi).map(
    (r, idx) => ({
      rowIndex: idx + 2,
      idInspeksi: asCell(r, 0),
      tanggal: asCell(r, 1),
      idSupir: asCell(r, 2),
      namaSupir: asCell(r, 3),
      parameter: Array.from({ length: 18 }, (_, i) => asCell(r, 4 + i) || 'YA'),
      totalSkor: parseNumericCell(r[22]),
      statusKelaikan: asCell(r, 23) || 'SIAP OPERASIONAL',
      petugas: asCell(r, 24),
      keterangan: asCell(r, 25),
    })
  );

  const evaluasiPengemudi: DriverEvaluationRecord[] = asRows(raw.evaluasiPengemudi).map(
    (r, idx) => ({
      rowIndex: idx + 2,
      idEvaluasi: asCell(r, 0),
      tanggal: asCell(r, 1),
      idSupir: asCell(r, 2),
      namaSupir: asCell(r, 3),
      parameter: Array.from({ length: 31 }, (_, i) => asCell(r, 4 + i) || 'YA'),
      totalSkor: parseNumericCell(r[35]),
      persentase: parseNumericCell(r[36]),
      kategori: asCell(r, 37) || 'BAIK',
      evaluator: asCell(r, 38),
      keterangan: asCell(r, 39),
    })
  );

  const userLog: UserLogRecord[] = asRows(raw.userLog).map((r, idx) => ({
    rowIndex: idx + 2,
    idLog: asCell(r, 0),
    tanggalAktivitas: asCell(r, 1),
    emailUser: asCell(r, 2),
    namaUser: asCell(r, 3),
    aktivitas: asCell(r, 4),
    modul: asCell(r, 5),
    idData: asCell(r, 6),
    keterangan: asCell(r, 7),
  }));

  const hakAkses: UserAccessRecord[] = asRows(raw.hakAkses).map((r, idx) => {
    const role = parseRole(asCell(r, 2));
    return {
      rowIndex: idx + 2,
      email: asCell(r, 0).toLowerCase(),
      nama: asCell(r, 1),
      role,
      allowedTabs: parseAllowedTabs(asCell(r, 3), role),
      status: asCell(r, 4).toUpperCase() === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
      updatedAt: asCell(r, 5),
    };
  });

  const existingSheets = Array.isArray(raw.existingSheets)
    ? raw.existingSheets.map((s) => String(s))
    : [...REQUIRED_13_SHEETS];
  const missingSheets = Array.isArray(raw.missingSheets)
    ? raw.missingSheets.map((s) => String(s))
    : REQUIRED_13_SHEETS.filter((name) => !existingSheets.includes(name));

  return {
    spreadsheetTitle: String(raw.spreadsheetName || SPREADSHEET_NAME),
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
    lastSyncedAt: String(raw.syncedAt || formatJakartaDateTime()),
  };
}

async function parseAppsScriptJsonResponse(res: Response): Promise<{
  ok: boolean;
  error?: string;
  result?: Record<string, unknown>;
  data?: unknown;
}> {
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Permintaan ke Apps Script gagal (HTTP ${res.status}).`);
  }

  const trimmed = text.trim();
  if (trimmed.startsWith('<') || trimmed.toLowerCase().includes('<!doctype html')) {
    throw new Error(
      'Apps Script mengembalikan halaman HTML, bukan JSON. Pastikan Code.gs sudah diperbarui dan deployment Web App disetel ke "Who has access: Anyone".'
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new Error(
      'Respons dari Apps Script bukan format JSON yang valid. Periksa kembali kode Code.gs dan URL deployment /exec.'
    );
  }

  if (parsed.ok !== true) {
    throw new Error(String(parsed.error || 'Sinkronisasi ke Google Sheets gagal.'));
  }

  return {
    ok: true,
    result:
      parsed.result && typeof parsed.result === 'object'
        ? (parsed.result as Record<string, unknown>)
        : undefined,
    data: parsed.data,
  };
}

/**
 * Mengambil seluruh data terbaru dari Google Sheets via Apps Script Web App (GET ?action=syncAll).
 */
export async function fetchFromAppsScript(
  rawUrl: string,
  token?: string,
  fetchFn: typeof fetch = fetch
): Promise<{ data: PortalData; spreadsheetId?: string }> {
  const validation = validateAppsScriptUrl(rawUrl);
  if (!validation.valid) {
    throw new Error(validation.error || 'URL Web App Apps Script tidak valid.');
  }

  const target = new URL(validation.url);
  target.searchParams.set('action', 'syncAll');
  target.searchParams.set('ts', String(Date.now()));
  if (token && token.trim()) {
    target.searchParams.set('token', token.trim());
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetchFn(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    const parsed = await parseAppsScriptJsonResponse(res);
    const rawData = parsed.data as RawAppsScriptData | undefined;
    return {
      data: mapAppsScriptResponseToPortalData(parsed.data),
      spreadsheetId: rawData?.spreadsheetId ? String(rawData.spreadsheetId) : undefined,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Waktu koneksi ke Google Sheets habis (timeout). Coba muat ulang.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Mengirim perubahan data ke Google Sheets via Apps Script Web App (POST text/plain untuk hindari CORS preflight).
 */
export async function postToAppsScript(
  rawUrl: string,
  action: AppsScriptAction,
  payload: unknown,
  actor?: AppsScriptActor,
  token?: string,
  fetchFn: typeof fetch = fetch
): Promise<{ result?: Record<string, unknown>; data: PortalData }> {
  const validation = validateAppsScriptUrl(rawUrl);
  if (!validation.valid) {
    throw new Error(validation.error || 'URL Web App Apps Script tidak valid.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetchFn(validation.url, {
      method: 'POST',
      redirect: 'follow',
      // Wajib text/plain agar browser tidak mengirim preflight OPTIONS ke Apps Script
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        payload,
        actor: actor || null,
        token: token?.trim() || undefined,
      }),
      signal: controller.signal,
    });
    const parsed = await parseAppsScriptJsonResponse(res);
    return {
      result: parsed.result,
      data: mapAppsScriptResponseToPortalData(parsed.data),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Waktu kirim data ke Google Sheets habis (timeout). Coba lagi.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
