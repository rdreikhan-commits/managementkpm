import React, { useState } from 'react';
import { Check, Copy, Users, X } from 'lucide-react';
import { ROLE_PRESETS } from '../constants/schema';
import type { RoleName } from '../types/portal';
import { isManagementScopeRole } from '../services/dataScope';

export interface ProvisionedAccountSummary {
  email: string;
  nama: string;
  role: RoleName;
  menuCount: number;
}

interface TeamPackSummaryModalProps {
  accounts: ProvisionedAccountSummary[];
  skippedCount?: number;
  onClose: () => void;
}

export const TeamPackSummaryModal: React.FC<TeamPackSummaryModalProps> = ({
  accounts,
  skippedCount = 0,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (accounts.length === 0) return null;

  const handleCopy = async () => {
    const lines = [
      'Daftar Akun Portal Maintenance KPM Trans',
      '----------------------------------------',
      ...accounts.map((acc, idx) => {
        const roleLabel = ROLE_PRESETS[acc.role]?.label || acc.role;
        const scopeLabel = isManagementScopeRole(acc.role)
          ? 'Dasbor Pusat (Semua Akun)'
          : 'Data Akun Sendiri -> Masuk ke Dasbor Pusat';
        return `${idx + 1}. ${roleLabel} | Login: ${acc.email} | Akses: ${scopeLabel}`;
      }),
      '',
      'Kata sandi: gunakan kata sandi yang baru saja Anda tetapkan saat membuat paket akun.',
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ringkasan Paket Akun Tim"
        className="w-full sm:max-w-lg rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[88vh] flex flex-col animate-kpm-sheet"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-11 w-11 rounded-2xl bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#0B1E45]">
                {accounts.length} Akun Tim Berhasil Dibuat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {skippedCount > 0
                  ? `${skippedCount} akun sudah ada sebelumnya tidak ditimpa.`
                  : 'Gunakan kata sandi yang baru Anda buat untuk masuk.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup ringkasan akun"
            className="h-10 w-10 rounded-full bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#003B99] inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-[#F8FAFE] px-4">
          {accounts.map((acc) => {
            const roleLabel = ROLE_PRESETS[acc.role]?.label || acc.role;
            const isMgmt = isManagementScopeRole(acc.role);
            return (
              <div key={acc.email} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#0B1E45] truncate">{roleLabel}</p>
                  <p className="text-xs font-mono text-[#003B99] truncate mt-0.5">{acc.email}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {acc.menuCount} menu ·{' '}
                    {isMgmt ? 'Dasbor Pusat (Semua Akun)' : 'Data Sendiri · Masuk ke Pusat'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Daftar Akun Disalin' : 'Salin Daftar Akun'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] px-4 rounded-2xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-extrabold transition-colors active:scale-[0.98]"
          >
            Selesai &amp; Lanjut
          </button>
        </div>
      </div>
    </div>
  );
};
