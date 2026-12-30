import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileCheck2, FileText, Share2, X } from 'lucide-react';
import {
  buildSuratJalanShareText,
  downloadSuratJalanPdf,
  downloadSuratJalanPng,
  renderSuratJalanDataUrl,
  shareDataUrlOrText,
  type SuratJalanData,
} from '../utils/qrAndCards';

interface SuratJalanModalProps {
  suratJalan: SuratJalanData;
  onClose: () => void;
}

export const SuratJalanModal: React.FC<SuratJalanModalProps> = ({ suratJalan, onClose }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'png' | 'pdf' | 'share' | null>(null);

  useEffect(() => {
    let active = true;
    renderSuratJalanDataUrl(suratJalan)
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal membuat Surat Jalan.');
      });
    return () => {
      active = false;
    };
  }, [suratJalan]);

  const handleDownloadPdf = async () => {
    setBusy('pdf');
    try {
      await downloadSuratJalanPdf(suratJalan);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPng = async () => {
    setBusy('png');
    try {
      await downloadSuratJalanPng(suratJalan);
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      await shareDataUrlOrText({
        title: `Surat Jalan ${suratJalan.nomorSurat}`,
        text: buildSuratJalanShareText(suratJalan),
        filename: `${suratJalan.nomorSurat.replace(/[^A-Za-z0-9_-]+/g, '_')}.png`,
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
        aria-label={`Surat Jalan ${suratJalan.nomorSurat}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[92vh] overflow-y-auto animate-kpm-sheet space-y-4"
      >
        <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileCheck2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B1E45] truncate">
                Surat Jalan Terbit
              </h2>
              <p className="text-xs font-mono text-slate-500 truncate">
                {suratJalan.nomorSurat}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Surat Jalan"
            className="h-10 w-10 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] inline-flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F3F7FD] p-3 flex items-center justify-center">
          {error ? (
            <p className="text-xs font-semibold text-red-600 py-8">{error}</p>
          ) : !previewUrl ? (
            <p className="text-xs text-slate-500 py-14">Menerbitkan Surat Jalan...</p>
          ) : (
            <img
              src={previewUrl}
              alt={`Surat Jalan ${suratJalan.nomorSurat}`}
              className="w-full max-w-sm h-auto rounded-xl shadow-md border border-slate-200"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>{busy === 'pdf' ? '...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-[#082357] hover:bg-[#0B1E45] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>{busy === 'png' ? '...' : 'Download PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <Share2 className="h-4 w-4" />
            <span>{busy === 'share' ? '...' : 'Bagikan / WA'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
