import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  FilePlus2,
  ExternalLink,
  Smartphone,
  Trash2,
  HardDrive,
} from 'lucide-react';
import { SHEET_NAMES } from '../constants/schema';
import type { PortalData, ToastItem } from '../types/portal';
import { formatJakartaDateTime } from '../services/sheetsApi';
import type { SingleExportSheetKey } from '../utils/excelExport';

interface BackupSyncViewProps {
  data: PortalData;
  onClearAllData: () => void;
  onLoadStarterData: () => void;
  onRestoreBackup: (tabsPayload: Record<string, (string | number)[][]>, filename: string) => void;
  onNotify: (type: ToastItem['type'], title: string, message?: string) => void;
}

interface ModuleExportItem {
  key: SingleExportSheetKey;
  title: string;
  subtitle: string;
  count: number;
}

export const BackupSyncView: React.FC<BackupSyncViewProps> = ({
  data,
  onClearAllData,
  onLoadStarterData,
  onRestoreBackup,
  onNotify,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const moduleExports: ModuleExportItem[] = [
    {
      key: 'kendaraan',
      title: 'Master Armada',
      subtitle: 'Daftar kendaraan, nomor polisi, KM, & status',
      count: data.kendaraan.length,
    },
    {
      key: 'supir',
      title: 'Master Supir',
      subtitle: 'Biodata supir, nomor HP, SIM, & status',
      count: data.supir.length,
    },
    {
      key: 'perbaikan',
      title: 'Data Perbaikan',
      subtitle: 'Riwayat bengkel, sparepart, jasa, & biaya',
      count: data.perbaikan.length,
    },
    {
      key: 'kecelakaan',
      title: 'Kecelakaan & Tanggung Jawab',
      subtitle: 'Laporan insiden, investigasi, penetapan TJ & bayar',
      count: data.kecelakaan.length,
    },
    {
      key: 'inspeksi_mobil',
      title: 'Inspeksi Mobil (9 Aspek)',
      subtitle: 'Hasil cek kelaikan mingguan armada',
      count: data.inspeksiMobil.length,
    },
    {
      key: 'inspeksi_pengemudi',
      title: 'Inspeksi Pengemudi (18)',
      subtitle: 'Skor kesiapan fisik & seragam pengemudi',
      count: data.inspeksiPengemudi.length,
    },
    {
      key: 'evaluasi_pengemudi',
      title: 'Evaluasi Pengemudi (31)',
      subtitle: 'Penilaian keselamatan, perilaku & layanan',
      count: data.evaluasiPengemudi.length,
    },
  ];

  const buildBackupTabsObject = (): Record<string, (string | number)[][]> => ({
    [SHEET_NAMES.MASTER_KENDARAAN]: data.kendaraan.map((v) => [
      v.idKendaraan,
      v.noPolisi,
      v.noBody,
      v.merk,
      v.tipe,
      v.tahun,
      v.noRangka,
      v.kmTerakhir,
      v.statusKendaraan,
      v.tanggalInput,
      v.noMesin || '',
      v.masaBerlakuStnk || '',
      v.masaBerlakuKir || '',
      v.masaBerlakuKp || '',
    ]),
    [SHEET_NAMES.MASTER_SUPIR]: data.supir.map((d) => [
      d.idSupir,
      d.namaSupir,
      d.noHp,
      d.noSim,
      d.jenisSim,
      d.masaBerlakuSim,
      d.alamat,
      d.statusSupir,
      d.tanggalInput,
      d.tanggalLahir || '',
      d.mulaiBekerja || '',
      d.fotoSim || '',
      d.fotoKtp || '',
      d.fotoProfil || '',
    ]),
    [SHEET_NAMES.DATA_PERBAIKAN]: data.perbaikan.map((r) => [
      r.idPerbaikan,
      r.tanggalMasuk,
      r.noBody,
      r.kmKendaraan,
      r.jenisPerbaikan,
      r.keluhan,
      r.kerusakan,
      r.tindakan,
      r.namaBengkel,
      r.biayaSparepart,
      r.biayaJasa,
      r.totalBiaya,
      r.tanggalSelesai,
      r.status,
      r.linkDokumentasi,
      r.keterangan,
    ]),
    [SHEET_NAMES.DATA_KECELAKAAN]: data.kecelakaan.map((k) => [
      k.idKecelakaan,
      k.tanggalKejadian,
      k.noBody,
      k.namaSupir,
      k.lokasiKejadian,
      k.kronologiKejadian,
      k.jenisKecelakaan,
      k.kerusakanKendaraan,
      k.kerusakanPihakKetiga,
      k.estimasiBiaya,
      k.statusInvestigasi,
      k.linkDokumentasi,
      k.keterangan,
    ]),
    [SHEET_NAMES.INVESTIGASI]: data.investigasi.map((i) => [
      i.idInvestigasi,
      i.idKecelakaan,
      i.tanggalInvestigasi,
      i.petugasInvestigasi,
      i.faktaKejadian,
      i.buktiPendukung,
      i.keteranganSupir,
      i.keteranganSaksi,
      i.hasilInvestigasi,
      i.faktorPenyebab,
      i.rekomendasi,
      i.linkDokumen,
    ]),
    [SHEET_NAMES.TANGGUNG_JAWAB]: data.tanggungJawab.map((t) => [
      t.idTanggungJawab,
      t.idKecelakaan,
      t.idSupir,
      t.tanggalKeputusan,
      t.hasilPenetapan,
      t.pihakBertanggungJawab,
      t.persentaseTanggungJawab,
      t.nilaiTanggungJawab,
      t.alasanPenetapan,
      t.statusKesepakatan,
      t.linkBeritaAcara,
      t.keterangan,
    ]),
    [SHEET_NAMES.PEMBAYARAN]: data.pembayaran.map((p) => [
      p.idPembayaran,
      p.idTanggungJawab,
      p.tanggalPembayaran,
      p.jumlahPembayaran,
      p.metodePembayaran,
      p.buktiPembayaran,
      p.penerimaPembayaran,
      p.sisaTanggungan,
      p.keterangan,
    ]),
    [SHEET_NAMES.INSPEKSI_MOBIL]: data.inspeksiMobil.map((m) => [
      m.idInspeksi,
      m.tanggal,
      m.mingguKe,
      m.noBody,
      m.noPolisi,
      m.kmKendaraan,
      ...m.aspek,
      m.hasilAkhir,
      m.petugas,
      m.keterangan,
    ]),
    [SHEET_NAMES.INSPEKSI_PENGEMUDI]: data.inspeksiPengemudi.map((p) => [
      p.idInspeksi,
      p.tanggal,
      p.idSupir,
      p.namaSupir,
      ...p.parameter,
      p.totalSkor,
      p.statusKelaikan,
      p.petugas,
      p.keterangan,
    ]),
    [SHEET_NAMES.EVALUASI_PENGEMUDI]: data.evaluasiPengemudi.map((e) => [
      e.idEvaluasi,
      e.tanggal,
      e.idSupir,
      e.namaSupir,
      ...e.parameter,
      e.totalSkor,
      e.persentase,
      e.kategori,
      e.evaluator,
      e.keterangan,
    ]),
    [SHEET_NAMES.HAK_AKSES]: data.hakAkses.map((a) => [
      a.email,
      a.nama,
      a.role,
      a.allowedTabs.join(','),
      a.status,
      a.updatedAt,
    ]),
  });

  const triggerDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportFullExcel = async () => {
    setIsExporting(true);
    try {
      const { exportPortalToExcel } = await import('../utils/excelExport');
      const filename = await exportPortalToExcel(data);
      onNotify('success', 'Excel lengkap (.xlsx) diunduh', filename);
    } catch (err) {
      onNotify('error', 'Gagal mengunduh Excel', err instanceof Error ? err.message : undefined);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportFullPdf = async () => {
    setIsExporting(true);
    try {
      const { exportPortalToPdf } = await import('../utils/pdfExport');
      const filename = exportPortalToPdf(data);
      onNotify('success', 'Laporan PDF lengkap diunduh', filename);
    } catch (err) {
      onNotify('error', 'Gagal mengunduh PDF', err instanceof Error ? err.message : undefined);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSingleExcel = async (key: SingleExportSheetKey) => {
    setIsExporting(true);
    try {
      const { exportSingleSheetToExcel } = await import('../utils/excelExport');
      const filename = await exportSingleSheetToExcel(data, key);
      onNotify('success', 'Excel modul diunduh', filename);
    } catch (err) {
      onNotify('error', 'Gagal mengunduh Excel', err instanceof Error ? err.message : undefined);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSinglePdf = async (key: SingleExportSheetKey) => {
    setIsExporting(true);
    try {
      const { exportSingleSheetToPdf } = await import('../utils/pdfExport');
      const filename = exportSingleSheetToPdf(data, key);
      onNotify('success', 'PDF modul diunduh', filename);
    } catch (err) {
      onNotify('error', 'Gagal mengunduh PDF', err instanceof Error ? err.message : undefined);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      system: 'Portal Maintenance KPM Trans',
      exportedAt: formatJakartaDateTime(),
      tabs: buildBackupTabsObject(),
    };
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `backup-kpm-trans-${stamp}.json`;
    triggerDownload(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    onNotify('success', 'Backup JSON diunduh', filename);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.xlsx')) {
        const buffer = await file.arrayBuffer();
        const { parseExcelArrayBufferToTabs } = await import('../utils/excelExport');
        const parsed = await parseExcelArrayBufferToTabs(buffer);
        onRestoreBackup(parsed.tabs, `${file.name} (${parsed.totalRows} baris)`);
      } else if (lowerName.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed.tabs || typeof parsed.tabs !== 'object') {
          throw new Error('Format file backup JSON tidak valid.');
        }
        onRestoreBackup(parsed.tabs, file.name);
      } else {
        throw new Error('Gunakan file Excel (.xlsx) atau Backup (.json).');
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file impor.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Unduh Laporan Lengkap (Excel & PDF) */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0B1E45]">
              Unduh Laporan Lengkap (Excel &amp; PDF)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Unduh seluruh database Portal Maintenance KPM Trans dalam 1 file Excel (.xlsx) lengkap 13 tab atau laporan PDF siap cetak.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3.5 py-2 rounded-full">
            <HardDrive className="h-3.5 w-3.5" />
            <span>Tersimpan Otomatis · {data.lastSyncedAt || 'Aktif'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportFullExcel()}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-full shadow-sm disabled:opacity-60 whitespace-nowrap transition-all active:scale-95"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>
              {isExporting ? 'Menyiapkan...' : 'Unduh Excel Lengkap (.XLSX · 13 Tab)'}
            </span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportFullPdf()}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 text-xs font-bold text-white bg-[#F96B27] hover:bg-[#E25818] rounded-full shadow-sm disabled:opacity-60 whitespace-nowrap transition-all active:scale-95"
          >
            <FileText className="h-4 w-4" />
            <span>{isExporting ? 'Menyiapkan...' : 'Unduh Laporan Lengkap (.PDF)'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 min-h-[46px] px-5 py-2.5 text-xs font-bold text-[#003B99] bg-[#EBF2FC] hover:bg-[#dce8fa] rounded-full whitespace-nowrap transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Backup Cadangan (.JSON)</span>
          </button>
        </div>
      </div>

      {/* 2. Unduh Satu-Satu Per Modul (Excel & PDF) */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-[#0B1E45]">
            Unduh Satu-Satu Per Modul (Excel &amp; PDF)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih modul tertentu untuk diunduh langsung sebagai file Excel (.xlsx) atau PDF (.pdf).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {moduleExports.map((mod) => (
            <div
              key={mod.key}
              className="rounded-2xl bg-[#F3F7FD] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#0B1E45]">{mod.title}</h3>
                  <span className="text-xs font-mono font-bold text-[#0B5ED7] tabular-nums shrink-0">
                    {mod.count} data
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{mod.subtitle}</p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportSingleExcel(mod.key)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-bold bg-white hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-full shadow-xs transition-colors disabled:opacity-60"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportSinglePdf(mod.key)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-bold bg-white hover:bg-[#F96B27] text-[#F96B27] hover:text-white rounded-full shadow-xs transition-colors disabled:opacity-60"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Impor Data & Kelola Database */}
      <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-[#0B1E45]">
            Impor Data &amp; Pengelolaan Database
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-3">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">
              Pulihkan / Impor dari Excel (.XLSX) atau Backup (.JSON)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Unggah file <strong>.xlsx</strong> hasil unduhan KPM Trans atau file <strong>.json</strong> untuk memulihkan seluruh data. Data hasil impor langsung tersimpan permanen.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json"
              onChange={(e) => void handleFileImport(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#082357] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
            >
              <Upload className="h-3.5 w-3.5 text-[#F96B27]" />
              <span>Pilih File (.XLSX / .JSON)</span>
            </button>
            {importError && <p className="text-xs text-red-600 font-semibold">{importError}</p>}
          </div>

          <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-3">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">Reset &amp; Data Contoh</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Muat data contoh untuk uji coba atau kosongkan seluruh catatan operasional (akun pengguna tetap aman dan tidak terhapus).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onLoadStarterData}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold text-[#003B99] bg-white hover:bg-[#EBF2FC] rounded-full shadow-xs transition-colors"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Isi Data Contoh</span>
              </button>
              <button
                type="button"
                onClick={onClearAllData}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-full transition-all active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Kosongkan Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Aplikasi Android (.APK) & Google Play Store */}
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
                Aplikasi ini sudah memenuhi standar PWA dan siap dibungkus menjadi APK/AAB.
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
      </div>
    </div>
  );
};
