import React, { useRef } from 'react';
import { UploadCloud, ExternalLink, Loader2 } from 'lucide-react';

interface DriveUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  category: string;
  placeholder?: string;
  isUploading?: boolean;
  onRequestUpload: (file: File, category: string, onSuccessUrl: (url: string) => void) => void;
}

export const DriveUploadField: React.FC<DriveUploadFieldProps> = ({
  label,
  value,
  onChange,
  category,
  placeholder = 'Upload bukti atau tempel tautan (https://...)...',
  isUploading = false,
  onRequestUpload,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onRequestUpload(file, category, (url) => {
      onChange(url);
    });
    if (inputRef.current) inputRef.current.value = '';
  };

  const canOpenLink =
    Boolean(value) && (value.startsWith('https://') || value.startsWith('http://'));

  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1.5">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.pdf"
          onChange={handleFileSelected}
          className="hidden"
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          title="Lampirkan foto bukti lokal (JPG/PNG/WEBP)"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UploadCloud className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">Upload Bukti</span>
          <span className="sm:hidden">Bukti</span>
        </button>
        {canOpenLink && (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka tautan bukti"
            aria-label="Buka tautan bukti"
            className="h-11 w-11 rounded-2xl bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#0B5ED7] inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
};
