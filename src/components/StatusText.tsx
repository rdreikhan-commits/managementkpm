import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';

interface StatusTextProps {
  status: string;
}

/**
 * Clean semantic status text with icon (zero-pill discipline, WCAG AA compliant, no hue-only signaling).
 */
export const StatusText: React.FC<StatusTextProps> = ({ status }) => {
  const norm = String(status || '').trim().toUpperCase();

  const isGreen = [
    'AKTIF',
    'SELESAI',
    'SELESAI INVESTIGASI',
    'LAIK',
    'LAIK OPERASIONAL',
    'BAIK',
    'SANGAT BAIK',
    'SIAP OPERASIONAL',
    'SEPAKAT',
    'LUNAS',
    'YA',
  ].includes(norm);

  const isAmber = [
    'PERBAIKAN',
    'PROSES',
    'MENUNGGU INVESTIGASI',
    'CATATAN RINGAN',
    'PERLU TINDAK LANJUT',
    'NEGOSIASI',
    'CICILAN',
  ].includes(norm);

  const isRed = [
    'PERLU PEMERIKSAAN',
    'PERLU PEMBINAAN',
    'PERLU PERBAIKAN',
    'NONAKTIF',
    'TIDAK',
    'BELUM SEPAKAT',
  ].includes(norm);

  if (isGreen) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status || '-'}</span>
      </span>
    );
  }

  if (isAmber) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status || '-'}</span>
      </span>
    );
  }

  if (isRed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status || '-'}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 whitespace-nowrap">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status || '-'}</span>
    </span>
  );
};
