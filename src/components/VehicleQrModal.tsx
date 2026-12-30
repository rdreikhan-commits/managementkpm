import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, FileText, QrCode, X } from 'lucide-react';
import type { VehicleRecord } from '../types/portal';
import {
  buildUnitQrUrl,
  downloadVehicleQrStickerPdf,
  downloadVehicleQrStickerPng,
  renderVehicleQrStickerDataUrl,
} from '../utils/qrAndCards';

interface VehicleQrModalProps {
  vehicle: VehicleRecord;
  onClose: () => void;
}

export const VehicleQrModal: React.FC<VehicleQrModalProps> = ({ vehicle, onClose }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'png' | 'pdf' | null>(null);
  const [copied, setCopied] = useState(false);

  const targetUrl = buildUnitQrUrl(vehicle.noBody);

  useEffect(() => {
    let active = true;
    renderVehicleQrStickerDataUrl(vehicle)
      .then((url) => {
        if (active) setPreviewUrl(url);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal membuat QR Code.');
      });
    return () => {
      active = false;
    };
  }, [vehicle]);

  const handleDownloadPng = async () => {
    setBusy('png');
    try {
      await downloadVehicleQrStickerPng(vehicle);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    setBusy('pdf');
    try {
      await downloadVehicleQrStickerPdf(vehicle);
    } finally {
      setBusy(null);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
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
        aria-label={`QR Code Armada ${vehicle.noBody}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[92vh] overflow-y-auto animate-kpm-sheet space-y-4"
      >
        <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-10 w-10 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
              <QrCode className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B1E45] truncate">
                Stiker QR Unit {vehicle.noBody}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Cetak &amp; tempel di dashboard mobil untuk akses cepat inspeksi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup QR Code"
            className="h-10 w-10 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] inline-flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F3F7FD] p-3 flex items-center justify-center">
          {error ? (
            <p className="text-xs font-semibold text-red-600 py-8">{error}</p>
          ) : !previewUrl ? (
            <p className="text-xs text-slate-500 py-14">Menyiapkan stiker QR...</p>
          ) : (
            <img
              src={previewUrl}
              alt={`Stiker QR ${vehicle.noBody}`}
              className="w-64 sm:w-72 h-auto rounded-2xl shadow-md border border-slate-200"
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[11px] font-mono text-slate-600 flex items-center justify-between gap-2 transition-colors"
        >
          <span className="truncate">{targetUrl}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#0B5ED7] shrink-0" />
          )}
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>{busy === 'pdf' ? '...' : 'PDF Stiker'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={!previewUrl || busy !== null}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-[#082357] hover:bg-[#0B1E45] text-white text-xs font-bold disabled:opacity-60 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>{busy === 'png' ? '...' : 'PNG HD'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
