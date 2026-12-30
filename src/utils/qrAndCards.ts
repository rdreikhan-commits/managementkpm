import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  INSPEKSI_MOBIL_ASPEK,
  INSPEKSI_PENGEMUDI_PARAMS,
} from '../constants/schema';
import type {
  DriverInspectionRecord,
  DriverRecord,
  VehicleInspectionRecord,
  VehicleRecord,
} from '../types/portal';
import { formatDisplayDate, isInlineSafeImage } from './driverUtils';

export interface SuratJalanData {
  nomorSurat: string;
  jenis: 'INSPEKSI_MOBIL' | 'INSPEKSI_PENGEMUDI';
  tanggal: string;
  statusLabel: string;
  isLayak: boolean;
  petugas: string;
  keterangan: string;
  vehicle?: {
    idKendaraan?: string;
    noBody: string;
    noPolisi: string;
    merkTipe?: string;
    kmKendaraan: number;
    mingguKe?: string;
    aspek?: string[];
  };
  driver?: {
    idSupir: string;
    namaSupir: string;
    jenisSim?: string;
    noSim?: string;
    masaBerlakuSim?: string;
    noHp?: string;
    totalSkor?: number;
    parameter?: string[];
  };
}

function safeOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://kpmtrans.local';
}

export function buildDriverQrUrl(idSupir: string): string {
  return `${safeOrigin()}/?tab=master_supir&supir=${encodeURIComponent(idSupir)}`;
}

export function buildUnitQrUrl(noBody: string): string {
  return `${safeOrigin()}/?tab=inspeksi_mobil&unit=${encodeURIComponent(noBody)}`;
}

export function buildSuratJalanNumber(
  jenis: 'INSPEKSI_MOBIL' | 'INSPEKSI_PENGEMUDI',
  sourceId: string,
  tanggal: string
): string {
  const cleanDate = (tanggal || '').replace(/[^0-9]/g, '');
  const code = jenis === 'INSPEKSI_MOBIL' ? 'ARM' : 'DRV';
  const suffix = sourceId.replace(/[^A-Za-z0-9]/g, '');
  return `SJ/${code}/${cleanDate || 'KPM'}/${suffix}`;
}

export function buildSuratJalanQrUrl(sj: SuratJalanData): string {
  const tab = sj.jenis === 'INSPEKSI_MOBIL' ? 'inspeksi_mobil' : 'inspeksi_pengemudi';
  const params = new URLSearchParams({ tab, sj: sj.nomorSurat });
  if (sj.vehicle?.noBody) params.set('unit', sj.vehicle.noBody);
  if (sj.driver?.idSupir) params.set('supir', sj.driver.idSupir);
  return `${safeOrigin()}/?${params.toString()}`;
}

export function createSuratJalanFromVehicleInspection(
  rec: VehicleInspectionRecord,
  vehicle?: VehicleRecord
): SuratJalanData {
  const isLayak = rec.hasilAkhir.toUpperCase().includes('LAIK');
  return {
    nomorSurat: buildSuratJalanNumber('INSPEKSI_MOBIL', rec.idInspeksi, rec.tanggal),
    jenis: 'INSPEKSI_MOBIL',
    tanggal: rec.tanggal,
    statusLabel: rec.hasilAkhir,
    isLayak,
    petugas: rec.petugas,
    keterangan: rec.keterangan,
    vehicle: {
      idKendaraan: vehicle?.idKendaraan,
      noBody: rec.noBody,
      noPolisi: rec.noPolisi || vehicle?.noPolisi || '-',
      merkTipe: vehicle ? `${vehicle.merk} ${vehicle.tipe}`.trim() : undefined,
      kmKendaraan: rec.kmKendaraan,
      mingguKe: rec.mingguKe,
      aspek: rec.aspek,
    },
  };
}

export function createSuratJalanFromDriverInspection(
  rec: DriverInspectionRecord,
  driver?: DriverRecord
): SuratJalanData {
  const isLayak = rec.statusKelaikan.toUpperCase().includes('SIAP');
  return {
    nomorSurat: buildSuratJalanNumber('INSPEKSI_PENGEMUDI', rec.idInspeksi, rec.tanggal),
    jenis: 'INSPEKSI_PENGEMUDI',
    tanggal: rec.tanggal,
    statusLabel: rec.statusKelaikan,
    isLayak,
    petugas: rec.petugas,
    keterangan: rec.keterangan,
    driver: {
      idSupir: rec.idSupir,
      namaSupir: rec.namaSupir,
      jenisSim: driver?.jenisSim,
      noSim: driver?.noSim,
      masaBerlakuSim: driver?.masaBerlakuSim,
      noHp: driver?.noHp,
      totalSkor: rec.totalSkor,
      parameter: rec.parameter,
    },
  };
}

export async function generateQrDataUrl(text: string, size = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#082357',
      light: '#FFFFFF',
    },
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar.'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight = '800'
): string {
  let size = startSize;
  ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  }
  return ctx.font;
}

function getInitials(name: string): string {
  return (name || 'SP')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
}

function triggerDownloadUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function safeFileSlug(val: string): string {
  return (val || 'dokumen').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

// ============================================================================
// 1. DRIVER ID CARD (CR80 Landscape 85.6 × 53.98 mm -> 1012 × 638 px @ 300 DPI)
// ============================================================================
export async function renderDriverIdCardDataUrl(driver: DriverRecord): Promise<string> {
  const W = 1012;
  const H = 638;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  // Card Base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Subtle background wave decoration
  ctx.fillStyle = '#F3F7FD';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(360, 420, 680, 505);
  ctx.quadraticCurveTo(880, 555, W, 480);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Header Gradient
  const grad = ctx.createLinearGradient(0, 0, W, 150);
  grad.addColorStop(0, '#082357');
  grad.addColorStop(0.55, '#003B99');
  grad.addColorStop(1, '#0B5ED7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 146);

  // Orange accent stripe
  ctx.fillStyle = '#F96B27';
  ctx.fillRect(0, 146, W, 12);

  // Header Brand Text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('KPM TRANS', 44, 72);
  ctx.fillStyle = '#BFDBFE';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('KARTU IDENTITAS PENGEMUDI RESMI', 44, 108);

  // Status Pill in header right
  const isAktif = (driver.statusSupir || 'AKTIF').toUpperCase() === 'AKTIF';
  drawRoundedRect(ctx, W - 196, 46, 152, 50, 25);
  ctx.fillStyle = isAktif ? '#10B981' : '#EF4444';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isAktif ? 'AKTIF' : 'NONAKTIF', W - 120, 79);
  ctx.textAlign = 'left';

  // Profile Photo Box (left)
  const px = 44;
  const py = 196;
  const pw = 216;
  const ph = 270;

  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 24);
  ctx.fillStyle = '#EBF2FC';
  ctx.fill();
  ctx.clip();

  let photoDrawn = false;
  if (driver.fotoProfil && isInlineSafeImage(driver.fotoProfil)) {
    try {
      const img = await loadImage(driver.fotoProfil);
      drawCoverImage(ctx, img, px, py, pw, ph);
      photoDrawn = true;
    } catch {
      photoDrawn = false;
    }
  }
  if (!photoDrawn) {
    const pGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    pGrad.addColorStop(0, '#003B99');
    pGrad.addColorStop(1, '#0B5ED7');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 76px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(driver.namaSupir), px + pw / 2, py + ph / 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Photo border
  drawRoundedRect(ctx, px, py, pw, ph, 24);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0B5ED7';
  ctx.stroke();

  // ID badge under photo
  drawRoundedRect(ctx, px, py + ph + 18, pw, 48, 16);
  ctx.fillStyle = '#082357';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(driver.idSupir, px + pw / 2, py + ph + 50);
  ctx.textAlign = 'left';

  // Center Details
  const dx = 294;
  const maxDetailWidth = 445;

  ctx.fillStyle = '#64748B';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('NAMA PENGEMUDI', dx, 222);

  ctx.fillStyle = '#082357';
  fitText(ctx, driver.namaSupir.toUpperCase(), maxDetailWidth, 34, 22, '900');
  ctx.fillText(driver.namaSupir.toUpperCase(), dx, 260);

  // Divider
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(dx, 280, maxDetailWidth, 2);

  const infoRows: [string, string][] = [
    ['No. SIM', driver.noSim || '-'],
    ['Jenis SIM', driver.jenisSim || '-'],
    ['Berlaku SIM', driver.masaBerlakuSim ? formatDisplayDate(driver.masaBerlakuSim) : '-'],
    ['No. HP', driver.noHp || '-'],
    ['Mulai Kerja', driver.mulaiBekerja ? formatDisplayDate(driver.mulaiBekerja) : '-'],
  ];

  let ry = 324;
  for (const [label, value] of infoRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(label, dx, ry);
    ctx.fillStyle = '#0B1E45';
    ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(value.slice(0, 26), dx + 138, ry);
    ry += 44;
  }

  // QR Code Box (right)
  const qrUrl = await generateQrDataUrl(buildDriverQrUrl(driver.idSupir), 260);
  const qrImg = await loadImage(qrUrl);
  const qx = 768;
  const qy = 228;
  const qs = 200;

  drawRoundedRect(ctx, qx - 14, qy - 14, qs + 28, qs + 68, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#DCE8FA';
  ctx.stroke();

  ctx.drawImage(qrImg, qx, qy, qs, qs);
  ctx.fillStyle = '#003B99';
  ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN VERIFIKASI', qx + qs / 2, qy + qs + 26);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Portal KPM Trans', qx + qs / 2, qy + qs + 44);
  ctx.textAlign = 'left';

  // Footer
  ctx.fillStyle = '#475569';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Kartu ini wajib dibawa selama bertugas. Apabila ditemukan harap hubungi operasional KPM Trans.',
    44,
    H - 34
  );

  // Outer border for clean cutting guide
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  return canvas.toDataURL('image/png');
}

export async function downloadDriverIdCardPng(driver: DriverRecord): Promise<void> {
  const url = await renderDriverIdCardDataUrl(driver);
  triggerDownloadUrl(url, `ID_Card_${safeFileSlug(driver.idSupir)}_${safeFileSlug(driver.namaSupir)}.png`);
}

export async function downloadDriverIdCardPdf(driver: DriverRecord): Promise<void> {
  const url = await renderDriverIdCardDataUrl(driver);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [85.6, 53.98],
  });
  doc.addImage(url, 'PNG', 0, 0, 85.6, 53.98);
  doc.save(`ID_Card_${safeFileSlug(driver.idSupir)}_${safeFileSlug(driver.namaSupir)}.pdf`);
}

// ============================================================================
// 2. VEHICLE QR CODE STICKER (80 × 102 mm -> 800 × 1020 px)
// ============================================================================
export async function renderVehicleQrStickerDataUrl(vehicle: VehicleRecord): Promise<string> {
  const W = 800;
  const H = 1020;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Header
  const grad = ctx.createLinearGradient(0, 0, W, 175);
  grad.addColorStop(0, '#082357');
  grad.addColorStop(1, '#0B5ED7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 175);
  ctx.fillStyle = '#F96B27';
  ctx.fillRect(0, 175, W, 14);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 50px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('KPM TRANS', W / 2, 86);
  ctx.fillStyle = '#BFDBFE';
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('SCAN UNTUK INSPEKSI & CEK UNIT', W / 2, 134);

  // Big Unit Body & Plate
  ctx.fillStyle = '#082357';
  ctx.font = '900 76px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(vehicle.noBody, W / 2, 276);

  ctx.fillStyle = '#0B5ED7';
  ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(vehicle.noPolisi, W / 2, 326);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`${vehicle.merk} ${vehicle.tipe} (${vehicle.tahun})`, W / 2, 366);

  // Giant QR Code
  const qrUrl = await generateQrDataUrl(buildUnitQrUrl(vehicle.noBody), 480);
  const qrImg = await loadImage(qrUrl);
  const qs = 440;
  const qx = (W - qs) / 2;
  const qy = 408;

  drawRoundedRect(ctx, qx - 24, qy - 24, qs + 48, qs + 48, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#DCE8FA';
  ctx.stroke();

  ctx.drawImage(qrImg, qx, qy, qs, qs);

  // Footer info strip
  drawRoundedRect(ctx, 48, 892, W - 96, 86, 20);
  ctx.fillStyle = '#F3F7FD';
  ctx.fill();

  ctx.fillStyle = '#0B1E45';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`ID: ${vehicle.idKendaraan}`, W / 2, 930);

  const docs: string[] = [];
  if (vehicle.masaBerlakuStnk) docs.push(`STNK: ${formatDisplayDate(vehicle.masaBerlakuStnk)}`);
  if (vehicle.masaBerlakuKir) docs.push(`KIR: ${formatDisplayDate(vehicle.masaBerlakuKir)}`);
  if (vehicle.masaBerlakuKp) docs.push(`KP: ${formatDisplayDate(vehicle.masaBerlakuKp)}`);
  ctx.fillStyle = '#475569';
  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    docs.length > 0 ? docs.join('  ·  ') : 'Portal Maintenance KPM Trans',
    W / 2,
    960
  );

  ctx.textAlign = 'left';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  return canvas.toDataURL('image/png');
}

export async function downloadVehicleQrStickerPng(vehicle: VehicleRecord): Promise<void> {
  const url = await renderVehicleQrStickerDataUrl(vehicle);
  triggerDownloadUrl(url, `QR_Unit_${safeFileSlug(vehicle.noBody)}.png`);
}

export async function downloadVehicleQrStickerPdf(vehicle: VehicleRecord): Promise<void> {
  const url = await renderVehicleQrStickerDataUrl(vehicle);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 102],
  });
  doc.addImage(url, 'PNG', 0, 0, 80, 102);
  doc.save(`QR_Unit_${safeFileSlug(vehicle.noBody)}.pdf`);
}

// ============================================================================
// 3. SURAT JALAN / BUKTI KELAIKAN JALAN (PNG Preview & A4 Printable PDF)
// ============================================================================
export function buildSuratJalanShareText(sj: SuratJalanData): string {
  const lines = [
    `*SURAT JALAN - KPM TRANS*`,
    `No: ${sj.nomorSurat}`,
    `Tanggal: ${sj.tanggal}`,
    `Status: ${sj.statusLabel}`,
  ];
  if (sj.vehicle) {
    lines.push(
      `Unit: ${sj.vehicle.noBody} (${sj.vehicle.noPolisi})`,
      `KM: ${sj.vehicle.kmKendaraan.toLocaleString('id-ID')} km`
    );
    if (sj.vehicle.aspek) {
      const baik = sj.vehicle.aspek.filter((a) => a === 'BAIK').length;
      lines.push(`Hasil Cek Mobil: ${baik}/9 Aspek Baik`);
    }
  }
  if (sj.driver) {
    lines.push(`Pengemudi: ${sj.driver.namaSupir} (${sj.driver.idSupir})`);
    if (sj.driver.totalSkor !== undefined) {
      lines.push(`Skor Kesiapan: ${sj.driver.totalSkor}/18`);
    }
  }
  lines.push(`Petugas: ${sj.petugas}`);
  if (sj.keterangan) lines.push(`Catatan: ${sj.keterangan}`);
  lines.push(`Verifikasi: ${buildSuratJalanQrUrl(sj)}`);
  return lines.join('\n');
}

export async function renderSuratJalanDataUrl(sj: SuratJalanData): Promise<string> {
  const W = 900;
  const H = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Header
  const grad = ctx.createLinearGradient(0, 0, W, 150);
  grad.addColorStop(0, '#082357');
  grad.addColorStop(1, '#0B5ED7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 150);
  ctx.fillStyle = '#F96B27';
  ctx.fillRect(0, 150, W, 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 40px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('KPM TRANS', 48, 66);
  ctx.fillStyle = '#BFDBFE';
  ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('SURAT JALAN & BUKTI KELAIKAN OPERASIONAL', 48, 102);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(sj.nomorSurat, 48, 132);

  // Status Pill
  drawRoundedRect(ctx, W - 298, 52, 250, 52, 26);
  ctx.fillStyle = sj.isLayak ? '#10B981' : '#F96B27';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sj.statusLabel.slice(0, 22), W - 173, 85);
  ctx.textAlign = 'left';

  // Meta Info
  let y = 205;
  ctx.fillStyle = '#64748B';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TANGGAL PEMERIKSAAN', 48, y);
  ctx.fillText('PETUGAS PEMERIKSA', 360, y);
  ctx.fillText('JENIS SURAT', 660, y);
  y += 28;
  ctx.fillStyle = '#082357';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(sj.tanggal, 48, y);
  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(sj.petugas.slice(0, 22), 360, y);
  ctx.fillText(sj.jenis === 'INSPEKSI_MOBIL' ? 'Cek Armada' : 'Cek Pengemudi', 660, y);

  y += 32;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(48, y, W - 96, 2);
  y += 34;

  // Detail Box
  drawRoundedRect(ctx, 48, y, W - 96, sj.vehicle ? 128 : 128, 18);
  ctx.fillStyle = '#F3F7FD';
  ctx.fill();

  if (sj.vehicle) {
    ctx.fillStyle = '#003B99';
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DATA KENDARAAN', 74, y + 34);
    ctx.fillStyle = '#082357';
    ctx.font = '900 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${sj.vehicle.noBody} · ${sj.vehicle.noPolisi}`, 74, y + 76);
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `KM: ${sj.vehicle.kmKendaraan.toLocaleString('id-ID')} km${sj.vehicle.mingguKe ? `  ·  ${sj.vehicle.mingguKe}` : ''}${sj.vehicle.merkTipe ? `  ·  ${sj.vehicle.merkTipe}` : ''}`,
      74,
      y + 108
    );
  } else if (sj.driver) {
    ctx.fillStyle = '#003B99';
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DATA PENGEMUDI', 74, y + 34);
    ctx.fillStyle = '#082357';
    ctx.font = '900 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${sj.driver.namaSupir} (${sj.driver.idSupir})`, 74, y + 76);
    ctx.fillStyle = '#475569';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `SIM: ${sj.driver.jenisSim || '-'} ${sj.driver.noSim || ''}  ·  Skor: ${sj.driver.totalSkor ?? '-'}/18`,
      74,
      y + 108
    );
  }
  y += 160;

  // Checklist section
  ctx.fillStyle = '#082357';
  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  if (sj.vehicle?.aspek) {
    const baikCount = sj.vehicle.aspek.filter((a) => a === 'BAIK').length;
    ctx.fillText(`HASIL PEMERIKSAAN 9 ASPEK (${baikCount}/9 BAIK)`, 48, y);
    y += 22;
    INSPEKSI_MOBIL_ASPEK.forEach((label, idx) => {
      const val = sj.vehicle!.aspek![idx] || 'BAIK';
      const ok = val === 'BAIK';
      drawRoundedRect(ctx, 48, y, W - 96, 40, 10);
      ctx.fillStyle = idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF';
      ctx.fill();
      ctx.fillStyle = '#0B1E45';
      ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`${idx + 1}. ${label}`, 64, y + 26);
      ctx.fillStyle = ok ? '#059669' : '#DC2626';
      ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(val, W - 64, y + 26);
      ctx.textAlign = 'left';
      y += 44;
    });
  } else if (sj.driver?.parameter) {
    const skor = sj.driver.totalSkor ?? sj.driver.parameter.filter((p) => p === 'YA').length;
    ctx.fillText(`RINGKASAN 18 PARAMETER KESIAPAN (${skor}/18 YA)`, 48, y);
    y += 26;
    const issues = INSPEKSI_PENGEMUDI_PARAMS.map((label, idx) => ({
      label,
      val: sj.driver!.parameter![idx] || 'YA',
    })).filter((item) => item.val !== 'YA');

    drawRoundedRect(ctx, 48, y, W - 96, Math.max(120, 70 + issues.length * 36), 16);
    ctx.fillStyle = issues.length === 0 ? '#ECFDF5' : '#FFF7ED';
    ctx.fill();

    if (issues.length === 0) {
      ctx.fillStyle = '#047857';
      ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('Seluruh 18 parameter kesehatan & kesiapan terpenuhi.', 74, y + 54);
      ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('Pengemudi dinyatakan SIAP OPERASIONAL untuk perjalanan.', 74, y + 86);
    } else {
      ctx.fillStyle = '#C2410C';
      ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`Catatan parameter TIDAK (${issues.length}):`, 74, y + 36);
      let iy = y + 68;
      issues.slice(0, 8).forEach((item) => {
        ctx.fillStyle = '#7C2D12';
        ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(`• ${item.label.slice(0, 68)}`, 74, iy);
        iy += 32;
      });
    }
    y += Math.max(152, 102 + issues.length * 36);
  }

  // Notes
  y += 18;
  drawRoundedRect(ctx, 48, y, W - 96, 86, 14);
  ctx.fillStyle = '#F3F7FD';
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('CATATAN / KETERANGAN', 68, y + 28);
  ctx.fillStyle = '#0B1E45';
  ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText((sj.keterangan || 'Tidak ada catatan tambahan.').slice(0, 76), 68, y + 60);

  // Bottom: Signatures + QR Verification
  const bottomY = H - 230;
  const qrUrl = await generateQrDataUrl(buildSuratJalanQrUrl(sj), 220);
  const qrImg = await loadImage(qrUrl);

  ctx.drawImage(qrImg, 48, bottomY, 152, 152);
  ctx.fillStyle = '#003B99';
  ctx.font = '800 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('SCAN VERIFIKASI', 48, bottomY + 172);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(sj.nomorSurat, 48, bottomY + 190);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Petugas Pemeriksa', 430, bottomY + 24);
  ctx.fillText('Pengemudi / Operasional', 720, bottomY + 24);

  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(320, bottomY + 126, 220, 2);
  ctx.fillRect(610, bottomY + 126, 220, 2);

  ctx.fillStyle = '#082357';
  ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(sj.petugas.slice(0, 22), 430, bottomY + 152);
  ctx.fillText(sj.driver?.namaSupir?.slice(0, 22) || '( ........................ )', 720, bottomY + 152);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  return canvas.toDataURL('image/png');
}

export async function downloadSuratJalanPng(sj: SuratJalanData): Promise<void> {
  const url = await renderSuratJalanDataUrl(sj);
  triggerDownloadUrl(url, `${safeFileSlug(sj.nomorSurat)}.png`);
}

export async function downloadSuratJalanPdf(sj: SuratJalanData): Promise<void> {
  const url = await renderSuratJalanDataUrl(sj);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pdfW = 190;
  const pdfH = (1220 / 900) * pdfW;
  const yOffset = Math.max(8, (297 - pdfH) / 2);
  doc.addImage(url, 'PNG', 10, Math.min(10, yOffset), pdfW, Math.min(277, pdfH));
  doc.save(`${safeFileSlug(sj.nomorSurat)}.pdf`);
}

export async function shareDataUrlOrText(opts: {
  title: string;
  text: string;
  filename: string;
  dataUrl?: string;
}): Promise<'shared' | 'whatsapp'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (opts.dataUrl && typeof navigator.canShare === 'function') {
        const res = await fetch(opts.dataUrl);
        const blob = await res.blob();
        const file = new File([blob], opts.filename, { type: blob.type || 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: opts.title, text: opts.text, files: [file] });
          return 'shared';
        }
      }
      await navigator.share({ title: opts.title, text: opts.text });
      return 'shared';
    } catch {
      // user cancelled or browser rejected -> fallback to WA link below
    }
  }
  const waUrl = `https://wa.me/?text=${encodeURIComponent(opts.text)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return 'whatsapp';
}
