import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import type { ConfirmRequest } from '../types/portal';

interface ConfirmModalProps {
  request: ConfirmRequest | null;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ request, onClose }) => {
  const [submitting, setSubmitting] = useState(false);

  if (!request) return null;

  const isDanger = request.tone === 'danger';

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await request.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-3 sm:p-4 animate-kpm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden animate-kpm-modal">
        <div className="flex justify-end px-5 pt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF2FC] text-[#003B99] text-xs font-bold hover:bg-[#dce8fa] transition-colors min-h-[34px] active:scale-95"
            aria-label="Tutup dialog konfirmasi"
          >
            <X className="h-3.5 w-3.5" />
            <span>Tutup</span>
          </button>
        </div>

        <div className="px-6 pb-6 pt-1 text-center">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full shadow-md ${
              isDanger
                ? 'bg-red-600 text-white'
                : 'bg-gradient-to-br from-[#0B5ED7] to-[#003B99] text-white'
            }`}
          >
            {isDanger ? <AlertTriangle className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
          </div>

          <h3 id="confirm-modal-title" className="mt-4 text-lg font-extrabold text-[#0B1E45]">
            {request.title}
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {request.description}
          </p>

          {request.details && request.details.length > 0 && (
            <div className="mt-4 rounded-2xl bg-[#F3F7FD] px-4 py-3 text-left">
              <ul className="space-y-1.5 text-xs text-[#0B1E45]">
                {request.details.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F96B27]" />
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[46px] px-4 py-2.5 text-sm font-bold text-[#0B1E45] bg-[#EBF2FC] rounded-2xl hover:bg-[#dce8fa] transition-all active:scale-[0.98] whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className={`min-h-[46px] px-4 py-2.5 text-sm font-bold rounded-2xl transition-all active:scale-[0.98] whitespace-nowrap disabled:opacity-60 ${
                isDanger
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-[#0B5ED7] text-white hover:bg-[#003B99] shadow-md shadow-[#0B5ED7]/25'
              }`}
            >
              {submitting ? 'Memproses...' : request.confirmLabel || 'Konfirmasi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
