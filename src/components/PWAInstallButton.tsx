import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X, Share2, MoreVertical, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'inline' | 'account';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const label = isInstallable ? 'Pasang App' : 'Pasang HP';

  const triggerClass =
    variant === 'inline'
      ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] text-xs font-bold transition-all active:scale-95'
      : variant === 'account'
      ? 'w-full min-h-[46px] px-4 rounded-2xl bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] text-xs font-bold flex items-center justify-between transition-colors'
      : 'h-11 w-11 sm:w-auto sm:px-3.5 rounded-full bg-white hover:bg-[#F96B27] text-[#0B5ED7] hover:text-white shadow-sm inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Pasang Aplikasi KPM Trans di HP"
        aria-label={label}
        className={triggerClass}
      >
        {variant === 'account' ? (
          <>
            <span className="inline-flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#0B5ED7]" />
              <span>Pasang di HP (Android / iPhone)</span>
            </span>
            <Download className="h-4 w-4 text-[#0B5ED7]" />
          </>
        ) : (
          <>
            <Download className="h-4 w-4 shrink-0" />
            <span className={variant === 'header' ? 'hidden sm:inline' : ''}>{label}</span>
          </>
        )}
      </button>

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#082357]/60 backdrop-blur-xs p-4 animate-kpm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Cara Pasang Aplikasi KPM Trans"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl animate-kpm-modal space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Ikon KPM Trans"
                    className="h-12 w-12 rounded-2xl shadow-sm shrink-0"
                  />
                  <div>
                    <h3 className="text-base font-extrabold text-[#0B1E45]">
                      Pasang KPM Trans di HP
                    </h3>
                    <p className="text-xs text-slate-500">Tampil penuh seperti aplikasi Android</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Tutup panduan pasang"
                  className="h-9 w-9 rounded-full bg-[#EBF2FC] text-[#003B99] inline-flex items-center justify-center hover:bg-[#dce8fa] shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2.5 text-xs text-[#0B1E45]">
                  <p className="font-extrabold flex items-center gap-1.5 text-[#0B5ED7]">
                    <Share2 className="h-3.5 w-3.5" />
                    Langkah untuk iPhone / iPad (Safari):
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-700 leading-relaxed">
                    <li>Tekan tombol <strong>Share (Bagikan)</strong> di bagian bawah Safari.</li>
                    <li>Gulir ke bawah lalu pilih <strong>Add to Home Screen</strong>.</li>
                    <li>Tekan <strong>Add</strong> di pojok kanan atas.</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2.5 text-xs text-[#0B1E45]">
                  <p className="font-extrabold flex items-center gap-1.5 text-[#0B5ED7]">
                    <MoreVertical className="h-3.5 w-3.5" />
                    Langkah untuk Android (Chrome):
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-700 leading-relaxed">
                    <li>Buka URL aplikasi ini di <strong>Google Chrome</strong> Android.</li>
                    <li>Ketuk ikon menu <strong>⋮ (titik tiga)</strong> di kanan atas browser.</li>
                    <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                    <li>Ikon <strong>KPM Trans</strong> akan muncul di layar utama HP tanpa browser bar.</li>
                  </ol>
                </div>
              )}

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-[11px] text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Siap dijadikan APK / Play Store:</strong> Setelah aplikasi ini live di domain HTTPS (Vercel/Publish), buka <strong>pwabuilder.com</strong> untuk langsung mengunduh file <strong>.APK</strong> &amp; <strong>.AAB</strong> siap unggah ke Google Play Console.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[46px] rounded-2xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-extrabold transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
