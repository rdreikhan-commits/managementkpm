import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PortalData } from '../types/portal';
import { formatJakartaDateTime, formatRupiah } from '../services/sheetsApi';
import type { SingleExportSheetKey } from './excelExport';

const NAVY: [number, number, number] = [8, 35, 87];
const ROYAL: [number, number, number] = [11, 94, 215];
const ORANGE: [number, number, number] = [249, 107, 39];
const TINT: [number, number, number] = [243, 247, 253];
const TEXT_DARK: [number, number, number] = [11, 30, 69];

function drawPdfBanner(doc: jsPDF, title: string, subtitle: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(...ORANGE);
  doc.rect(0, 24, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('PORTAL MAINTENANCE KPM TRANS', 14, 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(219, 234, 254);
  doc.text(title, 14, 17);

  doc.setFontSize(8);
  doc.text(`Dicetak: ${formatJakartaDateTime()} WIB`, pageWidth - 14, 10.5, { align: 'right' });
  doc.text(subtitle, pageWidth - 14, 17, { align: 'right' });

  doc.setTextColor(...TEXT_DARK);
  return 32;
}

function addPageNumbers(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Portal Maintenance KPM Trans', 14, pageHeight - 7);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withTable.lastAutoTable?.finalY ?? fallback;
}

function drawSectionHeading(doc: jsPDF, label: string, startY: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;
  if (y > pageHeight - 36) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...NAVY);
  doc.text(label, 14, y);
  return y + 3;
}

interface ModulePdfTable {
  title: string;
  summary: string;
  head: string[];
  body: string[][];
}

function buildModuleTables(data: PortalData, key: SingleExportSheetKey): ModulePdfTable[] {
  switch (key) {
    case 'kendaraan': {
      const aktif = data.kendaraan.filter((v) => v.statusKendaraan === 'AKTIF').length;
      const perbaikan = data.kendaraan.filter((v) => v.statusKendaraan === 'PERBAIKAN').length;
      return [
        {
          title: 'MASTER KENDARAAN / ARMADA',
          summary: `Total: ${data.kendaraan.length} unit · Aktif: ${aktif} · Perbaikan: ${perbaikan}`,
          head: ['ID', 'No. Polisi', 'No. Body', 'Merk / Tipe', 'Tahun', 'No. Rangka', 'No. Mesin', 'KM Terakhir', 'STNK', 'KIR', 'KP', 'Status'],
          body: data.kendaraan.map((v) => [
            v.idKendaraan,
            v.noPolisi,
            v.noBody,
            `${v.merk} ${v.tipe}`.trim(),
            v.tahun,
            v.noRangka || '-',
            v.noMesin || '-',
            v.kmTerakhir.toLocaleString('id-ID'),
            v.masaBerlakuStnk || '-',
            v.masaBerlakuKir || '-',
            v.masaBerlakuKp || '-',
            v.statusKendaraan,
          ]),
        },
      ];
    }

    case 'supir': {
      const aktif = data.supir.filter((d) => d.statusSupir === 'AKTIF').length;
      return [
        {
          title: 'MASTER SUPIR / PENGEMUDI',
          summary: `Total: ${data.supir.length} supir · Aktif: ${aktif}`,
          head: ['ID', 'Nama Supir', 'No. HP', 'No. SIM', 'Jenis SIM', 'Berlaku SIM', 'Mulai Kerja', 'Status', 'Alamat'],
          body: data.supir.map((d) => [
            d.idSupir,
            d.namaSupir,
            d.noHp || '-',
            d.noSim || '-',
            d.jenisSim || '-',
            d.masaBerlakuSim || '-',
            d.mulaiBekerja || '-',
            d.statusSupir,
            d.alamat || '-',
          ]),
        },
      ];
    }

    case 'perbaikan': {
      const totalBiaya = data.perbaikan.reduce((s, r) => s + r.totalBiaya, 0);
      const proses = data.perbaikan.filter((r) => r.status === 'PROSES').length;
      return [
        {
          title: 'DATA PERBAIKAN ARMADA',
          summary: `Total: ${data.perbaikan.length} transaksi · Proses: ${proses} · Total Biaya: ${formatRupiah(totalBiaya)}`,
          head: [
            'ID',
            'Tgl Masuk',
            'No. Body',
            'KM',
            'Jenis',
            'Keluhan / Tindakan',
            'Bengkel',
            'Sparepart',
            'Jasa',
            'Total Biaya',
            'Status',
          ],
          body: data.perbaikan.map((r) => [
            r.idPerbaikan,
            r.tanggalMasuk,
            r.noBody,
            r.kmKendaraan.toLocaleString('id-ID'),
            r.jenisPerbaikan,
            [r.keluhan, r.tindakan].filter(Boolean).join(' — ') || '-',
            r.namaBengkel || '-',
            formatRupiah(r.biayaSparepart),
            formatRupiah(r.biayaJasa),
            formatRupiah(r.totalBiaya),
            r.status,
          ]),
        },
      ];
    }

    case 'kecelakaan': {
      const totalEstimasi = data.kecelakaan.reduce((s, k) => s + k.estimasiBiaya, 0);
      const tables: ModulePdfTable[] = [
        {
          title: 'DATA KECELAKAAN',
          summary: `Total: ${data.kecelakaan.length} kasus · Estimasi Biaya: ${formatRupiah(totalEstimasi)}`,
          head: ['ID', 'Tanggal', 'No. Body', 'Supir', 'Lokasi', 'Jenis', 'Estimasi Biaya', 'Status', 'Kronologi'],
          body: data.kecelakaan.map((k) => [
            k.idKecelakaan,
            k.tanggalKejadian,
            k.noBody,
            k.namaSupir,
            k.lokasiKejadian,
            k.jenisKecelakaan,
            formatRupiah(k.estimasiBiaya),
            k.statusInvestigasi,
            k.kronologiKejadian || '-',
          ]),
        },
      ];
      if (data.investigasi.length > 0) {
        tables.push({
          title: 'INVESTIGASI KECELAKAAN',
          summary: `Total: ${data.investigasi.length} berita acara investigasi`,
          head: ['ID Inv', 'ID Kecelakaan', 'Tanggal', 'Petugas', 'Faktor Penyebab', 'Hasil Investigasi', 'Rekomendasi'],
          body: data.investigasi.map((i) => [
            i.idInvestigasi,
            i.idKecelakaan,
            i.tanggalInvestigasi,
            i.petugasInvestigasi,
            i.faktorPenyebab,
            i.hasilInvestigasi,
            i.rekomendasi,
          ]),
        });
      }
      if (data.tanggungJawab.length > 0) {
        tables.push({
          title: 'PENETAPAN TANGGUNG JAWAB',
          summary: `Total: ${data.tanggungJawab.length} penetapan`,
          head: ['ID TJ', 'ID Kecelakaan', 'ID Supir', 'Tanggal', 'Pihak', 'Porsi', 'Nilai TJ', 'Kesepakatan'],
          body: data.tanggungJawab.map((t) => [
            t.idTanggungJawab,
            t.idKecelakaan,
            t.idSupir,
            t.tanggalKeputusan,
            t.pihakBertanggungJawab,
            `${t.persentaseTanggungJawab}%`,
            formatRupiah(t.nilaiTanggungJawab),
            t.statusKesepakatan,
          ]),
        });
      }
      if (data.pembayaran.length > 0) {
        tables.push({
          title: 'PEMBAYARAN TANGGUNG JAWAB',
          summary: `Total: ${data.pembayaran.length} transaksi pembayaran`,
          head: ['ID Bayar', 'ID TJ', 'Tanggal', 'Jumlah Bayar', 'Metode', 'Penerima', 'Sisa Tanggungan'],
          body: data.pembayaran.map((p) => [
            p.idPembayaran,
            p.idTanggungJawab,
            p.tanggalPembayaran,
            formatRupiah(p.jumlahPembayaran),
            p.metodePembayaran,
            p.penerimaPembayaran,
            formatRupiah(p.sisaTanggungan),
          ]),
        });
      }
      return tables;
    }

    case 'inspeksi_mobil': {
      const laik = data.inspeksiMobil.filter((m) => m.hasilAkhir === 'LAIK OPERASIONAL').length;
      return [
        {
          title: 'INSPEKSI MOBIL (9 ASPEK)',
          summary: `Total: ${data.inspeksiMobil.length} inspeksi · Laik Operasional: ${laik}`,
          head: ['ID', 'Tanggal', 'Minggu', 'No. Body', 'No. Polisi', 'KM', 'Aspek Bermasalah', 'Hasil Akhir', 'Petugas', 'Keterangan'],
          body: data.inspeksiMobil.map((m) => {
            const issueCount = m.aspek.filter((a) => a === 'PERLU PERBAIKAN').length;
            return [
              m.idInspeksi,
              m.tanggal,
              m.mingguKe,
              m.noBody,
              m.noPolisi,
              m.kmKendaraan.toLocaleString('id-ID'),
              issueCount === 0 ? 'Semua Baik (9/9)' : `${issueCount} aspek perlu perbaikan`,
              m.hasilAkhir,
              m.petugas,
              m.keterangan || '-',
            ];
          }),
        },
      ];
    }

    case 'inspeksi_pengemudi': {
      const siap = data.inspeksiPengemudi.filter((p) => p.statusKelaikan === 'SIAP OPERASIONAL').length;
      return [
        {
          title: 'INSPEKSI PENGEMUDI (18 PARAMETER)',
          summary: `Total: ${data.inspeksiPengemudi.length} pemeriksaan · Siap Operasional: ${siap}`,
          head: ['ID', 'Tanggal', 'ID Supir', 'Nama Supir', 'Skor', 'Status Kelaikan', 'Petugas', 'Keterangan'],
          body: data.inspeksiPengemudi.map((p) => [
            p.idInspeksi,
            p.tanggal,
            p.idSupir,
            p.namaSupir,
            `${p.totalSkor}/18`,
            p.statusKelaikan,
            p.petugas,
            p.keterangan || '-',
          ]),
        },
      ];
    }

    case 'evaluasi_pengemudi': {
      return [
        {
          title: 'EVALUASI PENGEMUDI (31 PARAMETER)',
          summary: `Total: ${data.evaluasiPengemudi.length} evaluasi`,
          head: ['ID', 'Tanggal', 'ID Supir', 'Nama Supir', 'Skor', 'Persentase', 'Kategori', 'Evaluator', 'Keterangan'],
          body: data.evaluasiPengemudi.map((e) => [
            e.idEvaluasi,
            e.tanggal,
            e.idSupir,
            e.namaSupir,
            `${e.totalSkor}/31`,
            `${e.persentase}%`,
            e.kategori,
            e.evaluator,
            e.keterangan || '-',
          ]),
        },
      ];
    }
  }
}

function renderAutoTable(doc: jsPDF, table: ModulePdfTable, startY: number): number {
  let y = drawSectionHeading(doc, `${table.title}  —  ${table.summary}`, startY);
  const body =
    table.body.length > 0
      ? table.body
      : [Array.from({ length: table.head.length }, (_, idx) => (idx === 0 ? 'Belum ada data tercatat.' : ''))];

  autoTable(doc, {
    startY: y,
    head: [table.head],
    body,
    theme: 'grid',
    margin: { left: 14, right: 14, bottom: 16 },
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: TEXT_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: {
      fillColor: TINT,
    },
  });

  return getLastTableY(doc, y + 12) + 8;
}

/**
 * Membangun dokumen PDF laporan lengkap (ringkasan KPI + seluruh modul data KPM Trans).
 */
export function buildPortalPdfDocument(data: PortalData): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let y = drawPdfBanner(
    doc,
    'Laporan Lengkap Operasional, Maintenance, Inspeksi & Insiden',
    `${data.kendaraan.length} Armada · ${data.supir.length} Supir · ${data.perbaikan.length} Perbaikan`
  );

  // Ringkasan KPI
  const totalBiayaPerbaikan = data.perbaikan.reduce((acc, r) => acc + r.totalBiaya, 0);
  const kpiRows: string[][] = [
    ['Total Kendaraan', String(data.kendaraan.length), 'Kendaraan Aktif', String(data.kendaraan.filter((v) => v.statusKendaraan === 'AKTIF').length)],
    ['Sedang Perbaikan', String(data.kendaraan.filter((v) => v.statusKendaraan === 'PERBAIKAN').length), 'Total Supir', String(data.supir.length)],
    ['Total Data Perbaikan', String(data.perbaikan.length), 'Total Biaya Perbaikan', formatRupiah(totalBiayaPerbaikan)],
    ['Total Kecelakaan', String(data.kecelakaan.length), 'Inspeksi Mobil (9)', String(data.inspeksiMobil.length)],
    ['Inspeksi Pengemudi (18)', String(data.inspeksiPengemudi.length), 'Evaluasi Pengemudi (31)', String(data.evaluasiPengemudi.length)],
  ];

  y = drawSectionHeading(doc, 'RINGKASAN KPI UTAMA', y);
  autoTable(doc, {
    startY: y,
    head: [['Indikator', 'Nilai', 'Indikator', 'Nilai']],
    body: kpiRows,
    theme: 'grid',
    margin: { left: 14, right: 14, bottom: 16 },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: TEXT_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: ROYAL,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      1: { fontStyle: 'bold', halign: 'right' },
      3: { fontStyle: 'bold', halign: 'right' },
    },
    alternateRowStyles: { fillColor: TINT },
  });
  y = getLastTableY(doc, y + 36) + 8;

  const moduleKeys: SingleExportSheetKey[] = [
    'kendaraan',
    'supir',
    'perbaikan',
    'kecelakaan',
    'inspeksi_mobil',
    'inspeksi_pengemudi',
    'evaluasi_pengemudi',
  ];

  for (const key of moduleKeys) {
    const tables = buildModuleTables(data, key);
    for (const table of tables) {
      y = renderAutoTable(doc, table, y);
    }
  }

  addPageNumbers(doc);
  return doc;
}

/**
 * Mengunduh seluruh laporan database KPM Trans dalam 1 file PDF siap cetak.
 */
export function exportPortalToPdf(data: PortalData, customFilename?: string): string {
  const doc = buildPortalPdfDocument(data);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `KPM-Trans-Laporan-Lengkap-${stamp}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Membangun dokumen PDF untuk 1 modul spesifik (unduh satu-satu).
 */
export function buildSingleModulePdfDocument(
  data: PortalData,
  sheetKey: SingleExportSheetKey
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const tables = buildModuleTables(data, sheetKey);
  const primary = tables[0];
  let y = drawPdfBanner(doc, `Laporan Modul: ${primary.title}`, primary.summary);

  for (const table of tables) {
    y = renderAutoTable(doc, table, y);
  }

  addPageNumbers(doc);
  return doc;
}

const SINGLE_PDF_NAMES: Record<SingleExportSheetKey, string> = {
  kendaraan: 'MASTER_KENDARAAN',
  supir: 'MASTER_SUPIR',
  perbaikan: 'DATA_PERBAIKAN',
  kecelakaan: 'DATA_KECELAKAAN',
  inspeksi_mobil: 'INSPEKSI_MOBIL',
  inspeksi_pengemudi: 'INSPEKSI_PENGEMUDI',
  evaluasi_pengemudi: 'EVALUASI_PENGEMUDI',
};

/**
 * Mengunduh 1 modul tertentu sebagai file PDF (.pdf).
 */
export function exportSingleSheetToPdf(
  data: PortalData,
  sheetKey: SingleExportSheetKey
): string {
  const doc = buildSingleModulePdfDocument(data, sheetKey);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `KPM-Trans-${SINGLE_PDF_NAMES[sheetKey]}-${stamp}.pdf`;
  doc.save(filename);
  return filename;
}
