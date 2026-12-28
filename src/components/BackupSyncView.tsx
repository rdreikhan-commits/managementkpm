import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  RefreshCw,
  Database,
  Copy,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FilePlus2,
  Link2,
  Unlink,
  AlertCircle,
  KeyRound,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { REQUIRED_13_SHEETS, SHEET_NAMES, DEFAULT_SPREADSHEET_ID } from '../constants/schema';
import type { PortalData } from '../types/portal';
import { formatJakartaDateTime } from '../services/sheetsApi';
import { validateAppsScriptUrl } from '../services/appsScriptClient';
import { generateCodeGs, generateIndexHtml } from '../utils/appsScriptGenerator';
import { StatusText } from './StatusText';

interface BackupSyncViewProps {
  data: PortalData;
  spreadsheetId: string;
  onChangeSpreadsheetId: (newId: string) => void;
  appsScriptUrl: string;
  syncToken: string;
  sheetsSyncError: string | null;
  onConnectAppsScript: (url: string, token: string) => Promise<void>;
  onDisconnectAppsScript: () => void;
  autoSyncSeconds: number;
  onChangeAutoSyncSeconds: (sec: number) => void;
  isSyncing: boolean;
  isConnected: boolean;
  onManualSync: () => void;
  onInitializeDatabase: (includeSeed: boolean) => void;
  onClearAllData: () => void;
  onCreateNewSpreadsheet: () => void;
  onRestoreBackup: (tabsPayload: Record<string, (string | number)[][]>, filename: string) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-xs text-[#0B1E45] focus:outline-none transition-colors';

export const BackupSyncView: React.FC<BackupSyncViewProps> = ({
  data,
  spreadsheetId,
  onChangeSpreadsheetId,
  appsScriptUrl,
  syncToken,
  sheetsSyncError,
  onConnectAppsScript,
  onDisconnectAppsScript,
  autoSyncSeconds,
  onChangeAutoSyncSeconds,
  isSyncing,
  isConnected,
  onManualSync,
  onInitializeDatabase,
  onClearAllData,
  onCreateNewSpreadsheet,
  onRestoreBackup,
}) => {
  const [inputSheetId, setInputSheetId] = useState(spreadsheetId);
  const [inputScriptUrl, setInputScriptUrl] = useState(appsScriptUrl);
  const [inputSyncToken, setInputSyncToken] = useState(syncToken);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [activeCodeTab, setActiveCodeTab] = useState<'code' | 'index'>('code');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputSheetId(spreadsheetId);
  }, [spreadsheetId]);

  useEffect(() => {
    setInputScriptUrl(appsScriptUrl);
  }, [appsScriptUrl]);

  useEffect(() => {
    setInputSyncToken(syncToken);
  }, [syncToken]);

  const handleSubmitConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const check = validateAppsScriptUrl(inputScriptUrl);
    if (!check.valid) {
      setUrlError(check.error || 'URL Web App Apps Script tidak valid.');
      return;
    }
    setIsTestingConnection(true);
    try {
      await onConnectAppsScript(check.url, inputSyncToken.trim());
    } finally {
      setIsTestingConnection(false);
    }
  };

  const codeGs = generateCodeGs(spreadsheetId);
  const indexHtml = generateIndexHtml();
  const displayedCode = activeCodeTab === 'code' ? codeGs : indexHtml;

  const buildBackupJsonObject = () => {
    return {
      system: 'Portal Maintenance KPM Trans',
      spreadsheetId,
      spreadsheetTitle: data.spreadsheetTitle,
      exportedAt: formatJakartaDateTime(),
      tabs: {
        [SHEET_NAMES.MASTER_KENDARAAN]: data.kendaraan.map((v) => [
          v.idKendaraan, v.noPolisi, v.noBody, v.merk, v.tipe, v.tahun, v.noRangka, v.kmTerakhir, v.statusKendaraan, v.tanggalInput,
        ]),
        [SHEET_NAMES.MASTER_SUPIR]: data.supir.map((d) => [
          d.idSupir, d.namaSupir, d.noHp, d.noSim, d.jenisSim, d.masaBerlakuSim, d.alamat, d.statusSupir, d.tanggalInput,
          d.tanggalLahir || '', d.mulaiBekerja || '', d.fotoSim || '', d.fotoKtp || '',
        ]),
        [SHEET_NAMES.DATA_PERBAIKAN]: data.perbaikan.map((r) => [
          r.idPerbaikan, r.tanggalMasuk, r.noBody, r.kmKendaraan, r.jenisPerbaikan, r.keluhan, r.kerusakan, r.tindakan, r.namaBengkel, r.biayaSparepart, r.biayaJasa, r.totalBiaya, r.tanggalSelesai, r.status, r.linkDokumentasi, r.keterangan,
        ]),
        [SHEET_NAMES.DATA_KECELAKAAN]: data.kecelakaan.map((k) => [
          k.idKecelakaan, k.tanggalKejadian, k.noBody, k.namaSupir, k.lokasiKejadian, k.kronologiKejadian, k.jenisKecelakaan, k.kerusakanKendaraan, k.kerusakanPihakKetiga, k.estimasiBiaya, k.statusInvestigasi, k.linkDokumentasi, k.keterangan,
        ]),
        [SHEET_NAMES.INVESTIGASI]: data.investigasi.map((i) => [
          i.idInvestigasi, i.idKecelakaan, i.tanggalInvestigasi, i.petugasInvestigasi, i.faktaKejadian, i.buktiPendukung, i.keteranganSupir, i.keteranganSaksi, i.hasilInvestigasi, i.faktorPenyebab, i.rekomendasi, i.linkDokumen,
        ]),
        [SHEET_NAMES.TANGGUNG_JAWAB]: data.tanggungJawab.map((t) => [
          t.idTanggungJawab, t.idKecelakaan, t.idSupir, t.tanggalKeputusan, t.hasilPenetapan, t.pihakBertanggungJawab, t.persentaseTanggungJawab, t.nilaiTanggungJawab, t.alasanPenetapan, t.statusKesepakatan, t.linkBeritaAcara, t.keterangan,
        ]),
        [SHEET_NAMES.PEMBAYARAN]: data.pembayaran.map((p) => [
          p.idPembayaran, p.idTanggungJawab, p.tanggalPembayaran, p.jumlahPembayaran, p.metodePembayaran, p.buktiPembayaran, p.penerimaPembayaran, p.sisaTanggungan, p.keterangan,
        ]),
        [SHEET_NAMES.INSPEKSI_MOBIL]: data.inspeksiMobil.map((m) => [
          m.idInspeksi, m.tanggal, m.mingguKe, m.noBody, m.noPolisi, m.kmKendaraan, ...m.aspek, m.hasilAkhir, m.petugas, m.keterangan,
        ]),
        [SHEET_NAMES.INSPEKSI_PENGEMUDI]: data.inspeksiPengemudi.map((p) => [
          p.idInspeksi, p.tanggal, p.idSupir, p.namaSupir, ...p.parameter, p.totalSkor, p.statusKelaikan, p.petugas, p.keterangan,
        ]),
        [SHEET_NAMES.EVALUASI_PENGEMUDI]: data.evaluasiPengemudi.map((e) => [
          e.idEvaluasi, e.tanggal, e.idSupir, e.namaSupir, ...e.parameter, e.totalSkor, e.persentase, e.kategori, e.evaluator, e.keterangan,
        ]),
        [SHEET_NAMES.HAK_AKSES]: data.hakAkses.map((a) => [
          a.email, a.nama, a.role, a.allowedTabs.join(','), a.status, a.updatedAt,
        ]),
      },
    };
  };

  const triggerDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = buildBackupJsonObject();
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `backup-kpm-trans-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleExportCsv = (sheetKey: 'kendaraan' | 'supir' | 'perbaikan' | 'kecelakaan') => {
    const map: Record<
      typeof sheetKey,
      { filename: string; headers: string[]; rows: (string | number)[][] }
    > = {
      kendaraan: {
        filename: 'MASTER_KENDARAAN.csv',
        headers: ['ID_KENDARAAN','NO_POLISI','NO_BODY','MERK','TIPE','TAHUN','NO_RANGKA','KM_TERAKHIR','STATUS_KENDARAAN','TANGGAL_INPUT'],
        rows: data.kendaraan.map((v) => [v.idKendaraan, v.noPolisi, v.noBody, v.merk, v.tipe, v.tahun, v.noRangka, v.kmTerakhir, v.statusKendaraan, v.tanggalInput]),
      },
      supir: {
        filename: 'MASTER_SUPIR.csv',
        headers: ['ID_SUPIR','NAMA_SUPIR','NO_HP','NO_SIM','JENIS_SIM','MASA_BERLAKU_SIM','ALAMAT','STATUS_SUPIR','TANGGAL_INPUT','TGL_LAHIR','MULAI_BEKERJA','FOTO_SIM','FOTO_KTP'],
        rows: data.supir.map((d) => [d.idSupir, d.namaSupir, d.noHp, d.noSim, d.jenisSim, d.masaBerlakuSim, d.alamat, d.statusSupir, d.tanggalInput, d.tanggalLahir || '', d.mulaiBekerja || '', d.fotoSim || '', d.fotoKtp || '']),
      },
      perbaikan: {
        filename: 'DATA_PERBAIKAN.csv',
        headers: ['ID_PERBAIKAN','TANGGAL_MASUK','NO_BODY','KM_KENDARAAN','JENIS_PERBAIKAN','KELUHAN','KERUSAKAN','TINDAKAN','NAMA_BENGKEL','BIAYA_SPAREPART','BIAYA_JASA','TOTAL_BIAYA','TANGGAL_SELESAI','STATUS'],
        rows: data.perbaikan.map((r) => [r.idPerbaikan, r.tanggalMasuk, r.noBody, r.kmKendaraan, r.jenisPerbaikan, r.keluhan, r.kerusakan, r.tindakan, r.namaBengkel, r.biayaSparepart, r.biayaJasa, r.totalBiaya, r.tanggalSelesai, r.status]),
      },
      kecelakaan: {
        filename: 'DATA_KECELAKAAN.csv',
        headers: ['ID_KECELAKAAN','TANGGAL_KEJADIAN','NO_BODY','NAMA_SUPIR','LOKASI_KEJADIAN','JENIS_KECELAKAAN','ESTIMASI_BIAYA','STATUS_INVESTIGASI'],
        rows: data.kecelakaan.map((k) => [k.idKecelakaan, k.tanggalKejadian, k.noBody, k.namaSupir, k.lokasiKejadian, k.jenisKecelakaan, k.estimasiBiaya, k.statusInvestigasi]),
      },
    };
    const target = map[sheetKey];
    const escapeCsv = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csv = [target.headers, ...target.rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    triggerDownload(target.filename, csv, 'text/csv;charset=utf-8');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed.tabs || typeof parsed.tabs !== 'object') {
          throw new Error('Format file backup JSON tidak valid.');
        }
        onRestoreBackup(parsed.tabs, file.name);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Gagal membaca file backup JSON.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(displayedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tabRowCounts: Record<string, number | string> = {
    [SHEET_NAMES.DASHBOARD]: 'KPI',
    [SHEET_NAMES.KPI_VIEW]: 'Ringkasan',
    [SHEET_NAMES.MASTER_KENDARAAN]: data.kendaraan.length,
    [SHEET_NAMES.MASTER_SUPIR]: data.supir.length,
    [SHEET_NAMES.DATA_PERBAIKAN]: data.perbaikan.length,
    [SHEET_NAMES.DATA_KECELAKAAN]: data.kecelakaan.length,
    [SHEET_NAMES.INVESTIGASI]: data.investigasi.length,
    [SHEET_NAMES.TANGGUNG_JAWAB]: data.tanggungJawab.length,
    [SHEET_NAMES.PEMBAYARAN]: data.pembayaran.length,
    [SHEET_NAMES.INSPEKSI_MOBIL]: data.inspeksiMobil.length,
    [SHEET_NAMES.INSPEKSI_PENGEMUDI]: data.inspeksiPengemudi.length,
    [SHEET_NAMES.EVALUASI_PENGEMUDI]: data.evaluasiPengemudi.length,
    [SHEET_NAMES.USER_LOG]: data.userLog.length,
  };

  return (
    <div className="space-y-5">
      {/* 1. Koneksi Live Google Sheets (Apps Script Web App - Tanpa Login Google) */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-base font-extrabold text-[#0B1E45]">
                Sinkronisasi Live Google Sheets
              </h2>
              <StatusText status={isConnected ? 'AKTIF' : 'PERLU PEMERIKSAAN'} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {isConnected ? (
                <>
                  Terhubung dua arah ke{' '}
                  <strong className="text-[#0B1E45]">{data.spreadsheetTitle}</strong> ·{' '}
                  <span className="font-mono">{data.lastSyncedAt || 'Tersinkron'}</span>
                </>
              ) : (
                'Saat ini berjalan di Mode Lokal. Tempel URL Web App Apps Script (/exec) agar semua perubahan langsung masuk ke Google Sheets tanpa perlu login Google.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] rounded-full whitespace-nowrap transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka Sheets</span>
            </a>
            <button
              type="button"
              onClick={onManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full disabled:opacity-60 whitespace-nowrap transition-all active:scale-95"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : isConnected ? 'Sinkron Sekarang' : 'Muat Ulang'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitConnect} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-7">
              <label
                htmlFor="apps-script-url-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                URL Web App Apps Script (/exec)
              </label>
              <input
                id="apps-script-url-input"
                type="url"
                value={inputScriptUrl}
                onChange={(e) => {
                  setInputScriptUrl(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div className="lg:col-span-5">
              <label
                htmlFor="apps-script-token-input"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>Sync Token (Opsional)</span>
              </label>
              <input
                id="apps-script-token-input"
                type="password"
                autoComplete="off"
                value={inputSyncToken}
                onChange={(e) => setInputSyncToken(e.target.value)}
                placeholder="Kosongkan jika SYNC_TOKEN tidak diatur"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          {(urlError || sheetsSyncError) && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="font-semibold leading-relaxed">{urlError || sheetsSyncError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={isTestingConnection || isSyncing}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full disabled:opacity-60 whitespace-nowrap transition-all active:scale-95"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>
                {isTestingConnection ? 'Menghubungkan...' : 'Hubungkan & Tes Sinkron'}
              </span>
            </button>
            {(appsScriptUrl || isConnected) && (
              <button
                type="button"
                onClick={() => {
                  setUrlError(null);
                  setInputScriptUrl('');
                  setInputSyncToken('');
                  onDisconnectAppsScript();
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 rounded-full whitespace-nowrap transition-colors"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Putuskan Koneksi</span>
              </button>
            )}
          </div>
        </form>

        <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2 text-xs text-slate-700">
          <p className="font-extrabold text-[#0B1E45]">
            Cara mengaktifkan sinkronisasi Google Sheets (sekali saja):
          </p>
          <ol className="list-decimal list-inside space-y-1 leading-relaxed">
            <li>
              Buka Google Sheet Anda → menu <strong>Extensions → Apps Script</strong>.
            </li>
            <li>
              Salin kode <strong>Code.gs</strong> terbaru di bagian bawah halaman ini, tempel, lalu simpan.
            </li>
            <li>
              Klik <strong>Deploy → New deployment → Web app</strong>, atur{' '}
              <strong>Execute as: Me</strong> dan <strong>Who has access: Anyone</strong>.
            </li>
            <li>
              Salin URL berakhiran <strong>/exec</strong>, tempel di kolom di atas, lalu klik{' '}
              <strong>Hubungkan &amp; Tes Sinkron</strong>.
            </li>
          </ol>
        </div>

        <div className="rounded-2xl bg-[#EBF2FC]/70 border border-[#0B5ED7]/15 p-4 space-y-2.5 text-xs text-[#0B1E45]">
          <p className="font-extrabold">
            Deploy Otomatis di Vercel (supaya semua HP langsung tersinkron tanpa setting ulang):
          </p>
          <p className="text-slate-600 leading-relaxed">
            Buka <strong>Vercel → Project → Settings → Environment Variables</strong>, tambahkan
            variabel berikut lalu <strong>Redeploy</strong>. Data tetap disimpan di cache lokal HP
            agar cepat &amp; tidak hilang saat sinyal putus, sekaligus langsung masuk ke Google Sheets
            setiap kali input:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[11px]">
            <div className="rounded-xl bg-white px-3 py-2 border border-slate-200">
              <p className="font-bold text-[#0B5ED7]">VITE_APPS_SCRIPT_URL</p>
              <p className="text-slate-500 mt-0.5 font-sans">Wajib · URL /exec Apps Script</p>
            </div>
            <div className="rounded-xl bg-white px-3 py-2 border border-slate-200">
              <p className="font-bold text-[#0B5ED7]">VITE_SPREADSHEET_ID</p>
              <p className="text-slate-500 mt-0.5 font-sans">Opsional · ID Google Sheet</p>
            </div>
            <div className="rounded-xl bg-white px-3 py-2 border border-slate-200">
              <p className="font-bold text-[#0B5ED7]">VITE_SYNC_TOKEN</p>
              <p className="text-slate-500 mt-0.5 font-sans">Opsional · jika token diaktifkan</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Referensi Spreadsheet & Status 13 Tab */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0B1E45]">
              Pengaturan Spreadsheet &amp; Status Tab
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              <strong className="text-[#0B1E45]">{data.spreadsheetTitle}</strong> ·{' '}
              {isConnected ? 'Sumber data: Google Sheets Live' : 'Sumber data: Cache Lokal'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Spreadsheet ID / URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={inputSheetId}
                onChange={(e) => setInputSheetId(e.target.value)}
                placeholder={DEFAULT_SPREADSHEET_ID}
                className={`${INPUT_CLASS} font-mono flex-1`}
              />
              <button
                type="button"
                onClick={() => {
                  const raw = inputSheetId.trim();
                  const match = raw.match(/\/d\/([a-zA-Z0-9-_]+)/);
                  const extracted = match ? match[1] : raw;
                  onChangeSpreadsheetId(extracted || DEFAULT_SPREADSHEET_ID);
                }}
                className="min-h-[44px] px-4 py-2 text-xs font-bold bg-[#082357] text-white rounded-full hover:bg-[#003B99] whitespace-nowrap transition-colors"
              >
                Terapkan
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Auto-Sync</label>
            <select
              value={autoSyncSeconds}
              onChange={(e) => onChangeAutoSyncSeconds(Number(e.target.value))}
              className={`${INPUT_CLASS} font-bold`}
            >
              <option value={30}>Tiap 30 detik</option>
              <option value={60}>Tiap 60 detik</option>
              <option value={300}>Tiap 5 menit</option>
              <option value={0}>Manual saja</option>
            </select>
          </div>

          <div className="lg:col-span-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onInitializeDatabase(false)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] rounded-full whitespace-nowrap transition-colors"
            >
              <Database className="h-3.5 w-3.5" />
              <span>{isConnected ? 'Verifikasi / Setup 13 Tab' : 'Siapkan 13 Tab'}</span>
            </button>
            <button
              type="button"
              onClick={onClearAllData}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-full whitespace-nowrap transition-all active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Kosongkan Data Lokal</span>
            </button>
            <button
              type="button"
              onClick={onCreateNewSpreadsheet}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold text-slate-600 bg-[#F3F7FD] hover:bg-[#EBF2FC] rounded-full whitespace-nowrap transition-colors"
              title="Hanya untuk uji coba: isi 20 armada & 28 supir contoh"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>Isi Data Contoh</span>
            </button>
          </div>
        </div>

        {/* Status 13 Tab Google Sheets */}
        <div className="pt-2">
          <p className="text-xs font-bold text-slate-700 mb-2.5">
            Tab Database ({REQUIRED_13_SHEETS.length - data.missingSheets.length}/13)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {REQUIRED_13_SHEETS.map((sheetName) => {
              const exists = data.existingSheets.includes(sheetName);
              return (
                <div
                  key={sheetName}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#F3F7FD] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-[#0B1E45] truncate">{sheetName}</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {typeof tabRowCounts[sheetName] === 'number'
                        ? `${tabRowCounts[sheetName]} baris`
                        : tabRowCounts[sheetName]}
                    </p>
                  </div>
                  <StatusText status={exists ? 'AKTIF' : 'PERLU PERBAIKAN'} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Backup & Pemulihan Data */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-[#0B1E45]">Backup &amp; Pemulihan Data</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">Export</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Backup (.JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('kendaraan')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-bold bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] rounded-full"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>CSV Armada</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('supir')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-bold bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] rounded-full"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>CSV Supir</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('perbaikan')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-bold bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] rounded-full"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>CSV Perbaikan</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('kecelakaan')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-bold bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] rounded-full"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>CSV Kecelakaan</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">Restore Backup</h3>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#082357] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
            >
              <Upload className="h-3.5 w-3.5 text-[#F96B27]" />
              <span>Pilih File (.JSON)</span>
            </button>
            {importError && <p className="text-xs text-red-600 font-semibold">{importError}</p>}
          </div>
        </div>
      </div>

      {/* 4. Paket Google Apps Script Web App */}
      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0B1E45]">
              Kode Apps Script (Code.gs &amp; Index.html)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sudah dilengkapi API JSON dua arah (<span className="font-mono">doGet</span> &amp;{' '}
              <span className="font-mono">doPost</span>) dan dukungan opsional{' '}
              <span className="font-mono">SYNC_TOKEN</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F3F7FD] rounded-full">
              <button
                type="button"
                onClick={() => setActiveCodeTab('code')}
                className={`min-h-[34px] px-3.5 py-1 text-xs font-bold rounded-full transition-all ${
                  activeCodeTab === 'code' ? 'bg-[#0B5ED7] text-white' : 'text-slate-600'
                }`}
              >
                Code.gs
              </button>
              <button
                type="button"
                onClick={() => setActiveCodeTab('index')}
                className={`min-h-[34px] px-3.5 py-1 text-xs font-bold rounded-full transition-all ${
                  activeCodeTab === 'index' ? 'bg-[#0B5ED7] text-white' : 'text-slate-600'
                }`}
              >
                Index.html
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] rounded-full"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  activeCodeTab === 'code' ? 'Code.gs' : 'Index.html',
                  displayedCode
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold bg-[#F96B27] hover:bg-[#E25818] text-white rounded-full"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh</span>
            </button>
          </div>
        </div>

        <div className="max-h-96 overflow-auto bg-[#082357] p-5">
          <pre className="text-xs font-mono text-blue-100 leading-relaxed whitespace-pre">
            {displayedCode}
          </pre>
        </div>
      </div>

      {/* 5. Aplikasi Android (.APK) & Google Play Store (TWA / PWABuilder) */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#0B5ED7] to-[#003B99] text-white flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1E45]">
                Aplikasi Android (.APK) &amp; Google Play Store
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Aplikasi ini sudah memenuhi standar PWA (manifest, ikon 192/512/maskable, service worker offline) dan siap dibungkus menjadi APK/AAB.
              </p>
            </div>
          </div>
          <a
            href="https://www.pwabuilder.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold transition-colors shrink-0"
          >
            <span>Buka PWABuilder</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2 text-xs text-[#0B1E45]">
            <h3 className="font-extrabold text-[#0B5ED7]">1. Unduh .APK untuk Pasang Langsung</h3>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 leading-relaxed">
              <li>Deploy aplikasi ini ke domain HTTPS publik (misalnya Vercel atau tombol <strong>Publish</strong>).</li>
              <li>Buka <strong>pwabuilder.com</strong> lalu masukkan URL domain HTTPS aplikasi Anda.</li>
              <li>Pilih menu <strong>Package for stores → Android</strong> lalu klik <strong>Generate Package</strong>.</li>
              <li>Unduh file zip, ambil file <strong>.apk</strong> untuk langsung dipasang di HP Android supir/staf.</li>
            </ol>
          </div>

          <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2 text-xs text-[#0B1E45]">
            <h3 className="font-extrabold text-[#F96B27]">2. Unggah ke Google Play Store (.AAB)</h3>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-700 leading-relaxed">
              <li>Daftar akun <strong>Google Play Console</strong> (biaya sekali bayar USD $25 dari Google).</li>
              <li>Dari hasil download PWABuilder, gunakan file <strong>.aab</strong> (Android App Bundle).</li>
              <li>Simpan file <strong>assetlinks.json</strong> ke folder <span className="font-mono">public/.well-known/</span> agar tampil tanpa bar browser.</li>
              <li>Isi deskripsi, ikon 512×512 &amp; screenshot mobile, lalu kirim untuk review Google Play.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
