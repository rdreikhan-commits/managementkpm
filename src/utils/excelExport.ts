import ExcelJS from 'exceljs';
import { SHEET_HEADERS, SHEET_NAMES } from '../constants/schema';
import type { PortalData } from '../types/portal';
import { formatJakartaDateTime } from '../services/sheetsApi';

export type SingleExportSheetKey =
  | 'kendaraan'
  | 'supir'
  | 'perbaikan'
  | 'kecelakaan'
  | 'inspeksi_mobil'
  | 'inspeksi_pengemudi'
  | 'evaluasi_pengemudi';

const IMPORTABLE_SHEET_NAMES = new Set<string>([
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
]);

/**
 * Netralisasi teks berbahaya (Formula Injection) pada cell Excel yang berasal dari input pengguna.
 */
export function sanitizeExcelCellValue(value: unknown): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const str = String(value ?? '').replace(/\0/g, '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function getAllPortalTabRows(data: PortalData): Record<string, (string | number)[][]> {
  return {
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
    [SHEET_NAMES.USER_LOG]: data.userLog.map((l) => [
      l.idLog,
      l.tanggalAktivitas,
      l.emailUser,
      l.namaUser,
      l.aktivitas,
      l.modul,
      l.idData,
      l.keterangan,
    ]),
    [SHEET_NAMES.HAK_AKSES]: data.hakAkses.map((a) => [
      a.email,
      a.nama,
      a.role,
      a.allowedTabs.join(','),
      a.status,
      a.updatedAt,
    ]),
  };
}

function styleDataWorksheet(
  ws: ExcelJS.Worksheet,
  headers: string[],
  rows: (string | number)[][],
  currencyColIndices: number[] = [],
  numberColIndices: number[] = []
) {
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const headerRow = ws.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Calibri' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF082357' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF0B5ED7' } },
    };
  });

  rows.forEach((rawRow, idx) => {
    const safeRow = rawRow.map((val) => sanitizeExcelCellValue(val));
    const excelRow = ws.addRow(safeRow);
    excelRow.eachCell((cell, colNum) => {
      cell.font = { size: 10, name: 'Calibri', color: { argb: 'FF0B1E45' } };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F7FD' } };
      }
      if (currencyColIndices.includes(colNum) && typeof cell.value === 'number') {
        cell.numFmt = '"Rp"#,##0';
        cell.alignment = { horizontal: 'right' };
      } else if (numberColIndices.includes(colNum) && typeof cell.value === 'number') {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right' };
      }
    });
  });

  if (headers.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, rows.length + 1), column: headers.length },
    };
  }

  // Hitung lebar kolom otomatis yang proporsional
  headers.forEach((header, idx) => {
    let maxLen = header.length + 3;
    const sampleLimit = Math.min(rows.length, 200);
    for (let r = 0; r < sampleLimit; r++) {
      const valLen = String(rows[r]?.[idx] ?? '').length;
      if (valLen > maxLen) maxLen = valLen;
    }
    ws.getColumn(idx + 1).width = Math.min(42, Math.max(12, maxLen + 2));
  });
}

/**
 * Membangun Workbook Excel (.xlsx) lengkap dengan seluruh tab manajemen KPM Trans + ringkasan DASHBOARD.
 */
export function buildPortalWorkbook(data: PortalData): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Portal Maintenance KPM Trans';
  wb.created = new Date();
  wb.modified = new Date();

  // 1. Tab Ringkasan DASHBOARD
  const dash = wb.addWorksheet(SHEET_NAMES.DASHBOARD, {
    properties: { tabColor: { argb: 'FF0B5ED7' } },
  });
  dash.views = [{ state: 'frozen', ySplit: 3 }];
  dash.mergeCells('A1:C1');
  const titleCell = dash.getCell('A1');
  titleCell.value = 'PORTAL MAINTENANCE KPM TRANS — RINGKASAN DATABASE';
  titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF082357' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  dash.getRow(1).height = 28;

  dash.mergeCells('A2:C2');
  const subCell = dash.getCell('A2');
  subCell.value = `Diekspor pada: ${formatJakartaDateTime()} WIB · Siap dibuka di Microsoft Excel maupun diimpor langsung ke Google Sheets`;
  subCell.font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  dash.getRow(2).height = 20;

  const dashHeader = dash.addRow(['INDIKATOR KPI', 'NILAI', 'SUMBER TAB']);
  dashHeader.height = 22;
  dashHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B5ED7' } };
  });

  const totalBiayaPerbaikan = data.perbaikan.reduce((acc, r) => acc + r.totalBiaya, 0);
  const kpiRows: [string, { formula: string; result: number }, string, string][] = [
    [
      'Total Kendaraan',
      { formula: 'COUNTA(MASTER_KENDARAAN!A2:A10000)', result: data.kendaraan.length },
      'MASTER_KENDARAAN',
      '#,##0',
    ],
    [
      'Kendaraan Aktif',
      {
        formula: 'COUNTIF(MASTER_KENDARAAN!I2:I10000,"AKTIF")',
        result: data.kendaraan.filter((v) => v.statusKendaraan === 'AKTIF').length,
      },
      'MASTER_KENDARAAN',
      '#,##0',
    ],
    [
      'Sedang Perbaikan',
      {
        formula: 'COUNTIF(MASTER_KENDARAAN!I2:I10000,"PERBAIKAN")',
        result: data.kendaraan.filter((v) => v.statusKendaraan === 'PERBAIKAN').length,
      },
      'MASTER_KENDARAAN',
      '#,##0',
    ],
    [
      'Total Supir',
      { formula: 'COUNTA(MASTER_SUPIR!A2:A10000)', result: data.supir.length },
      'MASTER_SUPIR',
      '#,##0',
    ],
    [
      'Total Data Perbaikan',
      { formula: 'COUNTA(DATA_PERBAIKAN!A2:A10000)', result: data.perbaikan.length },
      'DATA_PERBAIKAN',
      '#,##0',
    ],
    [
      'Total Biaya Perbaikan',
      { formula: 'SUM(DATA_PERBAIKAN!L2:L10000)', result: totalBiayaPerbaikan },
      'DATA_PERBAIKAN',
      '"Rp"#,##0',
    ],
    [
      'Total Kecelakaan',
      { formula: 'COUNTA(DATA_KECELAKAAN!A2:A10000)', result: data.kecelakaan.length },
      'DATA_KECELAKAAN',
      '#,##0',
    ],
    [
      'Total Inspeksi Mobil',
      { formula: 'COUNTA(INSPEKSI_MOBIL!A2:A10000)', result: data.inspeksiMobil.length },
      'INSPEKSI_MOBIL',
      '#,##0',
    ],
    [
      'Total Inspeksi Pengemudi',
      { formula: 'COUNTA(INSPEKSI_PENGEMUDI!A2:A10000)', result: data.inspeksiPengemudi.length },
      'INSPEKSI_PENGEMUDI',
      '#,##0',
    ],
    [
      'Total Evaluasi Pengemudi',
      { formula: 'COUNTA(EVALUASI_PENGEMUDI!A2:A10000)', result: data.evaluasiPengemudi.length },
      'EVALUASI_PENGEMUDI',
      '#,##0',
    ],
  ];

  kpiRows.forEach(([label, formulaObj, source, numFmt], idx) => {
    const row = dash.addRow([label, formulaObj, source]);
    row.getCell(2).numFmt = numFmt;
    row.getCell(2).font = { bold: true, color: { argb: 'FF082357' } };
    row.getCell(2).alignment = { horizontal: 'right' };
    if (idx % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F7FD' } };
      });
    }
  });
  dash.getColumn(1).width = 30;
  dash.getColumn(2).width = 22;
  dash.getColumn(3).width = 24;

  // 2. Semua Tab Data Operasional & Master
  const allRows = getAllPortalTabRows(data);
  const sheetConfig: {
    name: string;
    currencyCols?: number[];
    numberCols?: number[];
  }[] = [
    { name: SHEET_NAMES.MASTER_KENDARAAN, numberCols: [8] },
    { name: SHEET_NAMES.MASTER_SUPIR },
    { name: SHEET_NAMES.DATA_PERBAIKAN, currencyCols: [10, 11, 12], numberCols: [4] },
    { name: SHEET_NAMES.DATA_KECELAKAAN, currencyCols: [10] },
    { name: SHEET_NAMES.INVESTIGASI },
    { name: SHEET_NAMES.TANGGUNG_JAWAB, currencyCols: [8], numberCols: [7] },
    { name: SHEET_NAMES.PEMBAYARAN, currencyCols: [4, 8] },
    { name: SHEET_NAMES.INSPEKSI_MOBIL, numberCols: [6] },
    { name: SHEET_NAMES.INSPEKSI_PENGEMUDI, numberCols: [23] },
    { name: SHEET_NAMES.EVALUASI_PENGEMUDI, numberCols: [36, 37] },
    { name: SHEET_NAMES.USER_LOG },
    { name: SHEET_NAMES.HAK_AKSES },
  ];

  for (const cfg of sheetConfig) {
    const ws = wb.addWorksheet(cfg.name);
    const headers = SHEET_HEADERS[cfg.name] || [];
    const rows = allRows[cfg.name] || [];
    styleDataWorksheet(ws, headers, rows, cfg.currencyCols, cfg.numberCols);
  }

  return wb;
}

async function downloadWorkbook(wb: ExcelJS.Workbook, filename: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Mengunduh seluruh database KPM Trans dalam 1 file Excel (.xlsx) berisi 13 tab terstruktur.
 */
export async function exportPortalToExcel(
  data: PortalData,
  customFilename?: string
): Promise<string> {
  const wb = buildPortalWorkbook(data);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `KPM-Trans-Database-${stamp}.xlsx`;
  await downloadWorkbook(wb, filename);
  return filename;
}

/**
 * Mengunduh satu modul spesifik menjadi file Excel (.xlsx) siap pakai.
 */
export async function exportSingleSheetToExcel(
  data: PortalData,
  sheetKey: SingleExportSheetKey
): Promise<string> {
  const allRows = getAllPortalTabRows(data);
  const mapping: Record<
    SingleExportSheetKey,
    { sheetName: string; currencyCols?: number[]; numberCols?: number[] }
  > = {
    kendaraan: { sheetName: SHEET_NAMES.MASTER_KENDARAAN, numberCols: [8] },
    supir: { sheetName: SHEET_NAMES.MASTER_SUPIR },
    perbaikan: { sheetName: SHEET_NAMES.DATA_PERBAIKAN, currencyCols: [10, 11, 12], numberCols: [4] },
    kecelakaan: { sheetName: SHEET_NAMES.DATA_KECELAKAAN, currencyCols: [10] },
    inspeksi_mobil: { sheetName: SHEET_NAMES.INSPEKSI_MOBIL, numberCols: [6] },
    inspeksi_pengemudi: { sheetName: SHEET_NAMES.INSPEKSI_PENGEMUDI, numberCols: [23] },
    evaluasi_pengemudi: { sheetName: SHEET_NAMES.EVALUASI_PENGEMUDI, numberCols: [36, 37] },
  };

  const target = mapping[sheetKey];
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Portal Maintenance KPM Trans';
  const ws = wb.addWorksheet(target.sheetName);
  styleDataWorksheet(
    ws,
    SHEET_HEADERS[target.sheetName] || [],
    allRows[target.sheetName] || [],
    target.currencyCols,
    target.numberCols
  );

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `KPM-Trans-${target.sheetName}-${stamp}.xlsx`;
  await downloadWorkbook(wb, filename);
  return filename;
}

function extractExcelCellValue(val: ExcelJS.CellValue): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'boolean') return val ? 'YA' : 'TIDAK';
  if (val instanceof Date) {
    const d = String(val.getDate()).padStart(2, '0');
    const m = String(val.getMonth() + 1).padStart(2, '0');
    return `${d}/${m}/${val.getFullYear()}`;
  }
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return extractExcelCellValue(val.result as ExcelJS.CellValue);
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text || '').join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
  }
  return String(val).trim();
}

/**
 * Mengurai file Excel (.xlsx) hasil ekspor / edit manual menjadi payload tab siap dipulihkan ke portal & Google Sheets.
 */
export async function parseExcelArrayBufferToTabs(buffer: ArrayBuffer): Promise<{
  tabs: Record<string, (string | number)[][]>;
  matchedSheets: string[];
  totalRows: number;
}> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const tabs: Record<string, (string | number)[][]> = {};
  const matchedSheets: string[] = [];
  let totalRows = 0;

  wb.eachSheet((ws) => {
    const canonical = ws.name.trim().toUpperCase();
    if (!IMPORTABLE_SHEET_NAMES.has(canonical)) return;

    const expectedCols = SHEET_HEADERS[canonical]?.length || 10;
    const rows: (string | number)[][] = [];

    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return; // Lewati baris header
      const values: (string | number)[] = [];
      for (let col = 1; col <= expectedCols; col++) {
        values.push(extractExcelCellValue(row.getCell(col).value));
      }
      if (String(values[0] ?? '').trim() !== '') {
        rows.push(values);
      }
    });

    tabs[canonical] = rows;
    matchedSheets.push(canonical);
    totalRows += rows.length;
  });

  if (matchedSheets.length === 0) {
    throw new Error(
      'Tidak ditemukan tab standar KPM Trans (seperti MASTER_KENDARAAN, DATA_PERBAIKAN, dll.) di dalam file Excel (.xlsx).'
    );
  }

  return { tabs, matchedSheets, totalRows };
}
