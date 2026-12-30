import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, Share2, X, IdCard } from 'lucide-react';
import type { DriverRecord } from '../types/portal';
import {
  buildDriverQrUrl,
  downloadDriverIdCardPdf,
  downloadDriverIdCardPng,
  renderDriverIdCardDataUrl,
  shareDataUrlOrText,
} from '../utils/qrAndCards';

interface DriverIdCardModalProps {
  driver: DriverRecord;
  onClose: () => void;
}

export const DriverIdCardModal: React.FC<DriverIdCardModalProps> = ({ driver, onClose }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'png' | 'pdf' | 'share' | null>(null);

  useEffect(() => {
    let active = true;
    renderDriverIdCardDataUrl(driver)
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal membuat ID Card.');
      });
    return () => {
      active = false;
    };
  }, [driver]);

  const handleDownloadPng = async () => {
    setBusy('png');
    try {
      await downloadDriverIdCardPng(driver);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    setBusy('pdf');
    try {
      await downloadDriverIdCardPdf(driver);
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      await shareDataUrlOrText({
        title: `ID Card ${driver.namaSupir}`,
        text: `ID Card Pengemudi KPM Trans\nNama: ${driver.namaSupir}\nID: ${driver.idSupir}\nSIM: ${driver.jenisSim} (${driver.noSim})\nVerifikasi: ${buildDriverQrUrl(driver.idSupir)}`,
        filename: `ID_Card_${driver.idSupir}.png`,
        dataUrl: previewUrl || undefined,
      });
    } finally {
      setBusy(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#082357]/60 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`ID Card ${driver.namaSupir}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[92vh] overflow-y-auto animate-kpm-sheet space-y-5"
      >
        <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-10 w-10 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
              <IdCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B1E45] truncate">
                ID Card Pengemudi
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {driver.idSupir} · {driver.namaSupir} · Ukuran CR80 siap cetak + QR Code
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ID Card"
            className="h-10 w-10 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] inline-flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F3F7FD] p-3 sm:p-4 flex items-center justify-center">
          {error ? (
            <p className="text-xs font-semibold text-red-600 py-8">{error}</p>
          ) : !previewUrl ? (
            <p className="text-xs text-slate-500 py-14">Menyiapkan pratinjau ID Card...</p>
          ) : (
            <img
              src={previewUrl}
              alt={`Pratinjau ID Card ${driver.namaSupir}`}
              className="w-full h-auto rounded-2xl shadow-lg border border-slate-200"
            />
          )}
        </div>

        {!driver.fotoProfil && (
          <p className="text-[11px] text-[#F96B27] font-semibold bg-orange-50 rounded-xl px-3.5 py-2">
            Tips: Unggah <strong>Foto Profil</strong> pada Edit Supir agar wajah pengemudi tampil di ID Card.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-full bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>{busy === 'pdf' ? 'Menyiapkan...' : 'Download PDF (CR80)'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-full bg-[#082357] hover:bg-[#0B1E45] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>{busy === 'png' ? 'Menyiapkan...' : 'Download PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <Share2 className="h-4 w-4" />
            <span>{busy === 'share' ? 'Membagikan...' : 'Bagikan / WA'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
