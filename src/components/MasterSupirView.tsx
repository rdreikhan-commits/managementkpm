import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  RefreshCw,
  ChevronUp,
  Pencil,
  Trash2,
  X,
  Upload,
  ExternalLink,
  AlertTriangle,
  Award,
  UserCheck,
  Calendar,
  Briefcase,
  CreditCard,
  FileText,
  IdCard,
  Camera,
} from 'lucide-react';
import type { PortalData, DriverRecord } from '../types/portal';
import {
  calculateTenureLabel,
  formatDisplayDate,
  getSimExpiryDays,
  isInlineSafeImage,
  isSafeHttpLink,
  isValidDocumentValue,
  toInputDateValue,
} from '../utils/driverUtils';
import { isAllowedEvidenceMime } from '../services/localStore';
import { StatusText } from './StatusText';
import { DriverIdCardModal } from './DriverIdCardModal';

export interface DriverPayload {
  namaSupir: string;
  noHp: string;
  noSim: string;
  jenisSim: string;
  masaBerlakuSim: string;
  alamat: string;
  statusSupir: 'AKTIF' | 'NONAKTIF';
  tanggalLahir: string;
  mulaiBekerja: string;
  fotoSim: string;
  fotoKtp: string;
  fotoProfil?: string;
}

interface MasterSupirViewProps {
  data: PortalData;
  canManage?: boolean;
  canDelete?: boolean;
  initialDriverId?: string | null;
  onAddSupir: (payload: DriverPayload) => void;
  onUpdateSupir?: (driver: DriverRecord, payload: DriverPayload) => void;
  onDeleteSupir?: (driver: DriverRecord) => void;
  onToggleStatus: (driver: DriverRecord, newStatus: 'AKTIF' | 'NONAKTIF') => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

/**
 * Kompres foto SIM/KTP ke JPEG ringan (~15-28 KB) agar aman disimpan
 * di localStorage maupun sel Google Sheets (batas 50.000 karakter/sel).
 */
async function compressImageToDataUrl(file: File, maxWidth = 640, quality = 0.65): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak valid.'));
    el.src = rawUrl;
  });
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  let out = canvas.toDataURL('image/jpeg', quality);
  if (out.length > 42000) {
    out = canvas.toDataURL('image/jpeg', 0.45);
  }
  return out;
}

function getInitials(name: string): string {
  return (name || 'SP')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
}

interface DocumentPreviewCardProps {
  label: string;
  value?: string;
}

const DocumentPreviewCard: React.FC<DocumentPreviewCardProps> = ({ label, value }) => {
  const trimmed = (value || '').trim();
  const isImg = isInlineSafeImage(trimmed);
  const isHttp = isSafeHttpLink(trimmed);
  const isRef = trimmed.startsWith('lampiran://');

  return (
    <div className="rounded-2xl bg-[#F3F7FD] p-3.5 space-y-2">
      <p className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
        <CreditCard className="h-3.5 w-3.5 text-[#0B5ED7]" />
        <span>{label}</span>
      </p>
      {!trimmed ? (
        <div className="h-28 rounded-xl bg-white border border-dashed border-slate-200 flex items-center justify-center text-[11px] text-slate-400 font-semibold">
          Belum diunggah
        </div>
      ) : isImg ? (
        <div className="rounded-xl overflow-hidden bg-white border border-slate-100">
          <img
            src={trimmed}
            alt={`Dokumen ${label}`}
            className="w-full h-36 object-cover"
          />
        </div>
      ) : isHttp ? (
        <div className="rounded-xl bg-white p-3.5 flex items-center justify-between gap-2 border border-slate-100">
          <span className="text-xs font-semibold text-[#0B1E45] truncate">Link Dokumen</span>
          <a
            href={trimmed}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5ED7] hover:text-[#003B99] shrink-0"
          >
            <span>Buka</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : isRef ? (
        <div className="rounded-xl bg-white p-3.5 flex items-center gap-2 text-xs text-slate-700 border border-slate-100">
          <FileText className="h-4 w-4 text-[#F96B27] shrink-0" />
          <span className="truncate font-mono">{trimmed.replace(/^lampiran:\/\//, '')}</span>
        </div>
      ) : (
        <div className="h-24 rounded-xl bg-white flex items-center justify-center text-[11px] text-slate-400">
          Format tidak didukung
        </div>
      )}
    </div>
  );
};

export const MasterSupirView: React.FC<MasterSupirViewProps> = ({
  data,
  canManage = true,
  canDelete = true,
  initialDriverId = null,
  onAddSupir,
  onUpdateSupir,
  onDeleteSupir,
  onToggleStatus,
}) => {
  const [editingDriver, setEditingDriver] = useState<DriverRecord | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(initialDriverId);
  const [idCardDriver, setIdCardDriver] = useState<DriverRecord | null>(null);

  const [namaSupir, setNamaSupir] = useState('');
  const [noHp, setNoHp] = useState('');
  const [noSim, setNoSim] = useState('');
  const [jenisSim, setJenisSim] = useState('B1 Umum');
  const [masaBerlakuSim, setMasaBerlakuSim] = useState('2028-12-31');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [mulaiBekerja, setMulaiBekerja] = useState('');
  const [fotoSim, setFotoSim] = useState('');
  const [fotoKtp, setFotoKtp] = useState('');
  const [fotoProfil, setFotoProfil] = useState('');
  const [alamat, setAlamat] = useState('');
  const [statusSupir, setStatusSupir] = useState<'AKTIF' | 'NONAKTIF'>('AKTIF');
  const [docError, setDocError] = useState<string | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState<'sim' | 'ktp' | 'profil' | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'AKTIF' | 'NONAKTIF'>('ALL');

  const simFileRef = useRef<HTMLInputElement>(null);
  const ktpFileRef = useRef<HTMLInputElement>(null);
  const profilFileRef = useRef<HTMLInputElement>(null);

  const selectedDriver = useMemo(
    () => (selectedDriverId ? data.supir.find((d) => d.idSupir === selectedDriverId) || null : null),
    [selectedDriverId, data.supir]
  );

  const resetForm = () => {
    setEditingDriver(null);
    setNamaSupir('');
    setNoHp('');
    setNoSim('');
    setJenisSim('B1 Umum');
    setMasaBerlakuSim('2028-12-31');
    setTanggalLahir('');
    setMulaiBekerja('');
    setFotoSim('');
    setFotoKtp('');
    setFotoProfil('');
    setAlamat('');
    setStatusSupir('AKTIF');
    setDocError(null);
  };

  const handleStartEdit = (d: DriverRecord) => {
    setEditingDriver(d);
    setNamaSupir(d.namaSupir);
    setNoHp(d.noHp);
    setNoSim(d.noSim);
    setJenisSim(d.jenisSim || 'B1 Umum');
    setMasaBerlakuSim(toInputDateValue(d.masaBerlakuSim) || d.masaBerlakuSim || '');
    setTanggalLahir(toInputDateValue(d.tanggalLahir));
    setMulaiBekerja(toInputDateValue(d.mulaiBekerja));
    setFotoSim(d.fotoSim || '');
    setFotoKtp(d.fotoKtp || '');
    setFotoProfil(d.fotoProfil || '');
    setAlamat(d.alamat || '');
    setStatusSupir(d.statusSupir === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF');
    setDocError(null);
    setSelectedDriverId(null);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleForm = () => {
    if (isFormOpen) {
      resetForm();
      setIsFormOpen(false);
    } else {
      resetForm();
      setIsFormOpen(true);
    }
  };

  const handleUploadDoc = async (kind: 'sim' | 'ktp' | 'profil', file?: File | null) => {
    if (!file) return;
    setDocError(null);
    if (kind === 'profil') {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
        setDocError('Foto profil harus berupa gambar JPG, PNG, atau WEBP.');
        return;
      }
    } else if (!isAllowedEvidenceMime(file.type)) {
      setDocError('Format file harus JPG, PNG, WEBP, atau PDF (SVG tidak diizinkan).');
      return;
    }
    setIsUploadingDoc(kind);
    try {
      let value = '';
      if (file.type.startsWith('image/')) {
        value = await compressImageToDataUrl(file, kind === 'profil' ? 380 : 640, kind === 'profil' ? 0.72 : 0.65);
      } else {
        value = `lampiran://${kind}/${file.name}`;
      }
      if (kind === 'sim') setFotoSim(value);
      else if (kind === 'ktp') setFotoKtp(value);
      else setFotoProfil(value);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Gagal memproses file dokumen.');
    } finally {
      setIsUploadingDoc(null);
      if (kind === 'sim' && simFileRef.current) simFileRef.current.value = '';
      if (kind === 'ktp' && ktpFileRef.current) ktpFileRef.current.value = '';
      if (kind === 'profil' && profilFileRef.current) profilFileRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDocError(null);
    if (!namaSupir.trim()) return;
    if (!isValidDocumentValue(fotoSim)) {
      setDocError('URL/File Foto SIM tidak valid. Gunakan upload JPG/PNG/WEBP/PDF atau link https://.');
      return;
    }
    if (!isValidDocumentValue(fotoKtp)) {
      setDocError('URL/File Foto KTP tidak valid. Gunakan upload JPG/PNG/WEBP/PDF atau link https://.');
      return;
    }
    const payload: DriverPayload = {
      namaSupir: namaSupir.trim(),
      noHp: noHp.trim(),
      noSim: noSim.trim(),
      jenisSim,
      masaBerlakuSim: formatDisplayDate(masaBerlakuSim),
      alamat: alamat.trim(),
      statusSupir,
      tanggalLahir: tanggalLahir ? formatDisplayDate(tanggalLahir) : '',
      mulaiBekerja: mulaiBekerja ? formatDisplayDate(mulaiBekerja) : '',
      fotoSim: fotoSim.trim(),
      fotoKtp: fotoKtp.trim(),
      fotoProfil: fotoProfil.trim(),
    };
    if (editingDriver && onUpdateSupir) {
      onUpdateSupir(editingDriver, payload);
    } else {
      onAddSupir(payload);
    }
    resetForm();
    setIsFormOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.supir.filter((d) => {
      if (filter !== 'ALL' && d.statusSupir !== filter) return false;
      if (!q) return true;
      return (
        d.idSupir.toLowerCase().includes(q) ||
        d.namaSupir.toLowerCase().includes(q) ||
        d.noSim.toLowerCase().includes(q) ||
        d.noHp.toLowerCase().includes(q)
      );
    });
  }, [data.supir, search, filter]);

  const activeDrivers = data.supir.filter((d) => d.statusSupir === 'AKTIF').length;
  const expiringSoonCount = data.supir.filter((d) => {
    const days = getSimExpiryDays(d.masaBerlakuSim);
    return days !== null && days <= 60;
  }).length;

  const driverDetailStats = useMemo(() => {
    if (!selectedDriver) return null;
    const insp = [...data.inspeksiPengemudi]
      .filter((i) => i.idSupir === selectedDriver.idSupir || i.namaSupir === selectedDriver.namaSupir)
      .reverse();
    const evals = [...data.evaluasiPengemudi]
      .filter((e) => e.idSupir === selectedDriver.idSupir || e.namaSupir === selectedDriver.namaSupir)
      .reverse();
    const accidents = [...data.kecelakaan]
      .filter((k) => k.namaSupir.toLowerCase() === selectedDriver.namaSupir.toLowerCase())
      .reverse();
    return { insp, evals, accidents };
  }, [selectedDriver, data.inspeksiPengemudi, data.evaluasiPengemudi, data.kecelakaan]);

  const renderSimExpiryNote = (dateStr: string) => {
    const days = getSimExpiryDays(dateStr);
    if (days === null) return null;
    if (days < 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-red-600">
          <AlertTriangle className="h-3 w-3" /> Kadaluarsa
        </span>
      );
    }
    if (days <= 60) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#F96B27]">
          <AlertTriangle className="h-3 w-3" /> {days} hr lagi
        </span>
      );
    }
    return null;
  };

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-medium text-blue-100/80">Pengemudi KPM Trans</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums">
            {data.supir.length}{' '}
            <span className="text-sm font-sans font-semibold text-blue-100/80">Supir</span>
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-blue-100">
            <span className="text-emerald-300 font-bold">{activeDrivers} AKTIF</span> ·{' '}
            {data.supir.length - activeDrivers} NONAKTIF
            {expiringSoonCount > 0 && (
              <>
                {' '}
                · <span className="text-[#FFB088] font-bold">{expiringSoonCount} SIM ≤60 hr</span>
              </>
            )}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleToggleForm}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-bold transition-all active:scale-95 shadow-sm whitespace-nowrap"
          >
            {isFormOpen ? <ChevronUp className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{isFormOpen ? 'Tutup Form' : 'Tambah Supir'}</span>
          </button>
        )}
      </div>

      {canManage && isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5 animate-kpm-enter"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-extrabold text-[#0B1E45]">
              {editingDriver ? `Edit Supir: ${editingDriver.namaSupir}` : 'Tambah Data Supir'}
            </h2>
            {editingDriver && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsFormOpen(false);
                }}
                className="text-xs font-bold text-[#F96B27] hover:text-[#E25818]"
              >
                Batal Edit
              </button>
            )}
          </div>

          {docError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700"
            >
              {docError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="supir-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Supir
              </label>
              <input
                id="supir-nama"
                type="text"
                value={namaSupir}
                onChange={(e) => setNamaSupir(e.target.value)}
                placeholder="Nama lengkap pengemudi"
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="supir-hp" className="block text-xs font-bold text-slate-700 mb-1.5">
                No HP
              </label>
              <input
                id="supir-hp"
                type="text"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="0812xxxxxxxx"
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="supir-tgl-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tanggal Lahir
              </label>
              <input
                id="supir-tgl-lahir"
                type="date"
                value={tanggalLahir}
                onChange={(e) => setTanggalLahir(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="supir-mulai-kerja" className="block text-xs font-bold text-slate-700 mb-1.5">
                Mulai Bekerja
              </label>
              <input
                id="supir-mulai-kerja"
                type="date"
                value={mulaiBekerja}
                onChange={(e) => setMulaiBekerja(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="supir-nosim" className="block text-xs font-bold text-slate-700 mb-1.5">
                No SIM
              </label>
              <input
                id="supir-nosim"
                type="text"
                value={noSim}
                onChange={(e) => setNoSim(e.target.value)}
                placeholder="Nomor SIM"
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="supir-jenissim" className="block text-xs font-bold text-slate-700 mb-1.5">
                Jenis SIM
              </label>
              <select
                id="supir-jenissim"
                value={jenisSim}
                onChange={(e) => setJenisSim(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="A Umum">A Umum</option>
                <option value="B1 Umum">B1 Umum</option>
                <option value="B2 Umum">B2 Umum</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
              </select>
            </div>
            <div>
              <label htmlFor="supir-exp-sim" className="block text-xs font-bold text-slate-700 mb-1.5">
                Masa Berlaku SIM
              </label>
              <input
                id="supir-exp-sim"
                type="date"
                value={toInputDateValue(masaBerlakuSim) || masaBerlakuSim}
                onChange={(e) => setMasaBerlakuSim(e.target.value)}
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="supir-status" className="block text-xs font-bold text-slate-700 mb-1.5">
                Status
              </label>
              <select
                id="supir-status"
                value={statusSupir}
                onChange={(e) => setStatusSupir(e.target.value as 'AKTIF' | 'NONAKTIF')}
                className={INPUT_CLASS}
              >
                <option value="AKTIF">AKTIF</option>
                <option value="NONAKTIF">NONAKTIF</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="supir-alamat" className="block text-xs font-bold text-slate-700 mb-1.5">
                Alamat
              </label>
              <input
                id="supir-alamat"
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Alamat domisili / pool"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Upload Foto Profil, SIM & KTP */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            {/* Upload Foto Profil (untuk ID Card) */}
            <div className="rounded-2xl bg-[#EBF2FC]/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#003B99] flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Foto Profil (ID Card)</span>
                </label>
                {fotoProfil && (
                  <button
                    type="button"
                    onClick={() => setFotoProfil('')}
                    className="text-[11px] font-bold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {isInlineSafeImage(fotoProfil) ? (
                  <img
                    src={fotoProfil}
                    alt="Foto Profil"
                    className="h-16 w-16 rounded-2xl object-cover border-2 border-[#0B5ED7] bg-white shrink-0"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-2xl bg-white border border-dashed border-[#0B5ED7]/40 text-[#0B5ED7] flex items-center justify-center text-xs font-extrabold shrink-0">
                    {getInitials(namaSupir || 'SP')}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <input
                    ref={profilFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleUploadDoc('profil', e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => profilFileRef.current?.click()}
                    disabled={isUploadingDoc === 'profil'}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isUploadingDoc === 'profil' ? '...' : 'Upload Foto'}</span>
                  </button>
                  <p className="text-[10px] text-slate-600">Tampil otomatis di ID Card</p>
                </div>
              </div>
            </div>
            {/* Upload SIM */}
            <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="supir-foto-sim" className="text-xs font-extrabold text-[#0B1E45]">
                  Upload / Link SIM
                </label>
                {fotoSim && (
                  <button
                    type="button"
                    onClick={() => setFotoSim('')}
                    className="text-[11px] font-bold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="supir-foto-sim"
                  type="text"
                  value={isInlineSafeImage(fotoSim) ? 'Foto SIM terlampir (terkompresi)' : fotoSim}
                  onChange={(e) => setFotoSim(e.target.value)}
                  readOnly={isInlineSafeImage(fotoSim)}
                  placeholder="https://drive.google.com/... atau upload"
                  className="flex-1 min-h-[42px] rounded-xl bg-white px-3 py-2 text-xs text-[#0B1E45] focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]/25"
                />
                <input
                  ref={simFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => void handleUploadDoc('sim', e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => simFileRef.current?.click()}
                  disabled={isUploadingDoc === 'sim'}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isUploadingDoc === 'sim' ? '...' : 'Upload SIM'}</span>
                </button>
              </div>
              {isInlineSafeImage(fotoSim) && (
                <img
                  src={fotoSim}
                  alt="Pratinjau SIM"
                  className="h-24 w-auto rounded-xl border border-slate-200 object-cover bg-white"
                />
              )}
            </div>

            {/* Upload KTP */}
            <div className="rounded-2xl bg-[#F3F7FD] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="supir-foto-ktp" className="text-xs font-extrabold text-[#0B1E45]">
                  Upload / Link KTP
                </label>
                {fotoKtp && (
                  <button
                    type="button"
                    onClick={() => setFotoKtp('')}
                    className="text-[11px] font-bold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="supir-foto-ktp"
                  type="text"
                  value={isInlineSafeImage(fotoKtp) ? 'Foto KTP terlampir (terkompresi)' : fotoKtp}
                  onChange={(e) => setFotoKtp(e.target.value)}
                  readOnly={isInlineSafeImage(fotoKtp)}
                  placeholder="https://drive.google.com/... atau upload"
                  className="flex-1 min-h-[42px] rounded-xl bg-white px-3 py-2 text-xs text-[#0B1E45] focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]/25"
                />
                <input
                  ref={ktpFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => void handleUploadDoc('ktp', e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => ktpFileRef.current?.click()}
                  disabled={isUploadingDoc === 'ktp'}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#0B5ED7] hover:bg-[#003B99] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isUploadingDoc === 'ktp' ? '...' : 'Upload KTP'}</span>
                </button>
              </div>
              {isInlineSafeImage(fotoKtp) && (
                <img
                  src={fotoKtp}
                  alt="Pratinjau KTP"
                  className="h-24 w-auto rounded-xl border border-slate-200 object-cover bg-white"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingDriver && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsFormOpen(false);
                }}
                className="min-h-[48px] px-5 py-3 text-sm font-bold text-slate-600 bg-[#F3F7FD] hover:bg-slate-200 rounded-full transition-colors"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98] whitespace-nowrap"
            >
              {editingDriver ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{editingDriver ? 'Simpan Perubahan' : 'Simpan Supir'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#0B1E45]">
              Daftar Pengemudi ({filtered.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Klik baris/kartu supir untuk membuka biodata, SIM/KTP &amp; riwayat evaluasi
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID, nama, SIM..."
                className="w-full sm:w-52 min-h-[42px] pl-10 pr-3.5 py-2 text-xs bg-[#F3F7FD] rounded-full focus:bg-white focus:ring-2 focus:ring-[#0B5ED7]/20 focus:outline-none text-[#0B1E45]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F3F7FD] rounded-full">
              {(['ALL', 'AKTIF', 'NONAKTIF'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`flex-1 sm:flex-none min-h-[34px] px-3.5 py-1 text-xs font-bold rounded-full transition-all whitespace-nowrap ${
                    filter === st
                      ? 'bg-[#0B5ED7] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1E45]'
                  }`}
                >
                  {st === 'ALL' ? 'Semua' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-100 px-4">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada data supir.
            </p>
          ) : (
            filtered.map((d) => {
              const nextStatus = d.statusSupir === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
              const hasSimDoc = Boolean(d.fotoSim?.trim());
              const hasKtpDoc = Boolean(d.fotoKtp?.trim());
              return (
                <div
                  key={d.idSupir}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDriverId(d.idSupir)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDriverId(d.idSupir);
                    }
                  }}
                  className="py-4 space-y-3 cursor-pointer active:bg-[#F3F7FD]/70 -mx-4 px-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {isInlineSafeImage(d.fotoProfil) ? (
                        <img
                          src={d.fotoProfil}
                          alt={d.namaSupir}
                          className="h-11 w-11 rounded-full object-cover border-2 border-[#EBF2FC] shrink-0"
                        />
                      ) : (
                        <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0 text-xs font-extrabold">
                          {getInitials(d.namaSupir)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#0B1E45] truncate">
                          {d.namaSupir}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                          {d.idSupir} · {d.noHp}
                        </p>
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span>{d.jenisSim} · Exp {d.masaBerlakuSim}</span>
                          {renderSimExpiryNote(d.masaBerlakuSim)}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[10px] font-bold">
                          <StatusText status={d.statusSupir} />
                          {(hasSimDoc || hasKtpDoc) && (
                            <span className="text-[#0B5ED7]">
                              {hasSimDoc && 'SIM'}
                              {hasSimDoc && hasKtpDoc && ' & '}
                              {hasKtpDoc && 'KTP'} ✓
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-14 flex-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setIdCardDriver(d)}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#082357] hover:bg-[#0B5ED7] text-white rounded-full transition-colors"
                    >
                      <IdCard className="h-3.5 w-3.5" />
                      <span>ID Card</span>
                    </button>
                    {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => onToggleStatus(d, nextStatus)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{nextStatus === 'AKTIF' ? 'Aktifkan' : 'Nonaktif'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(d)}
                            aria-label={`Edit supir ${d.namaSupir}`}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#F3F7FD] hover:bg-[#0B5ED7] text-[#0B1E45] hover:text-white rounded-full transition-colors"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        </>
                      )}
                    {canDelete && onDeleteSupir && (
                      <button
                        type="button"
                        onClick={() => onDeleteSupir(d)}
                        aria-label={`Hapus supir ${d.namaSupir}`}
                        className="h-9 w-9 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center transition-colors ml-auto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F7FD] text-xs font-bold text-slate-600">
                <th className="px-4 py-3.5 whitespace-nowrap">ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Nama Supir</th>
                <th className="px-4 py-3.5 whitespace-nowrap">No HP</th>
                <th className="px-4 py-3.5 whitespace-nowrap">SIM / Jenis</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Berlaku SIM</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Masa Kerja</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    Belum ada data supir.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const nextStatus = d.statusSupir === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
                  const hasSimDoc = Boolean(d.fotoSim?.trim());
                  const hasKtpDoc = Boolean(d.fotoKtp?.trim());
                  return (
                    <tr
                      key={d.idSupir}
                      onClick={() => setSelectedDriverId(d.idSupir)}
                      className="hover:bg-[#EBF2FC]/60 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                        {d.idSupir}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {isInlineSafeImage(d.fotoProfil) ? (
                            <img
                              src={d.fotoProfil}
                              alt={d.namaSupir}
                              className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <span className="h-8 w-8 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center text-[10px] font-extrabold shrink-0">
                              {getInitials(d.namaSupir)}
                            </span>
                          )}
                          <div>
                            <div className="font-extrabold text-[#0B5ED7]">{d.namaSupir}</div>
                            {(hasSimDoc || hasKtpDoc) && (
                              <div className="text-[10px] font-bold text-emerald-700">
                                Berkas: {hasSimDoc && 'SIM'}
                                {hasSimDoc && hasKtpDoc && ', '}
                                {hasKtpDoc && 'KTP'}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-700 whitespace-nowrap">
                        {d.noHp}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-mono text-slate-800">{d.noSim}</div>
                        <div className="text-[11px] text-slate-500">{d.jenisSim}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-700">{d.masaBerlakuSim}</div>
                        {renderSimExpiryNote(d.masaBerlakuSim)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                        {calculateTenureLabel(d.mulaiBekerja)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={d.statusSupir} />
                      </td>
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setIdCardDriver(d)}
                            aria-label={`ID Card ${d.namaSupir}`}
                            title="Lihat & Download ID Card"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-[#082357] hover:bg-[#0B5ED7] text-white rounded-full transition-colors"
                          >
                            <IdCard className="h-3.5 w-3.5" />
                            <span>ID</span>
                          </button>
                          {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onToggleStatus(d, nextStatus)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-colors"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  <span>{nextStatus === 'AKTIF' ? 'Aktifkan' : 'Nonaktif'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(d)}
                                  aria-label={`Edit supir ${d.namaSupir}`}
                                  title="Edit supir"
                                  className="h-8 w-8 rounded-full bg-[#F3F7FD] hover:bg-[#0B5ED7] text-[#0B1E45] hover:text-white inline-flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          {canDelete && onDeleteSupir && (
                            <button
                              type="button"
                              onClick={() => onDeleteSupir(d)}
                              aria-label={`Hapus supir ${d.namaSupir}`}
                              title="Hapus supir"
                              className="h-8 w-8 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail Supir */}
      {selectedDriver && driverDetailStats && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop"
          onClick={() => setSelectedDriverId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Supir ${selectedDriver.namaSupir}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[90vh] overflow-y-auto animate-kpm-sheet space-y-5"
          >
            <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {isInlineSafeImage(selectedDriver.fotoProfil) ? (
                  <img
                    src={selectedDriver.fotoProfil}
                    alt={selectedDriver.namaSupir}
                    className="h-14 w-14 rounded-full object-cover border-2 border-[#0B5ED7] shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-gradient-to-br from-[#082357] to-[#0B5ED7] text-white flex items-center justify-center text-lg font-extrabold shrink-0">
                    {getInitials(selectedDriver.namaSupir)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-mono text-slate-500">{selectedDriver.idSupir}</p>
                  <h2 className="text-xl font-extrabold text-[#0B1E45] truncate">
                    {selectedDriver.namaSupir}
                  </h2>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <StatusText status={selectedDriver.statusSupir} />
                    {renderSimExpiryNote(selectedDriver.masaBerlakuSim)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDriverId(null)}
                aria-label="Tutup detail supir"
                className="h-10 w-10 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] inline-flex items-center justify-center shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Biodata Lengkap */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">No HP</p>
                <p className="text-xs font-mono font-extrabold text-[#0B1E45] mt-1">
                  {selectedDriver.noHp || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">No SIM / Jenis</p>
                <p className="text-xs font-mono font-extrabold text-[#0B1E45] mt-1">
                  {selectedDriver.noSim || '-'}
                </p>
                <p className="text-[10px] text-slate-500">{selectedDriver.jenisSim}</p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Masa Berlaku SIM</p>
                <p className="text-xs font-mono font-extrabold text-[#0B1E45] mt-1">
                  {selectedDriver.masaBerlakuSim || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Tanggal Lahir
                </p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedDriver.tanggalLahir ? formatDisplayDate(selectedDriver.tanggalLahir) : '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                  <Briefcase className="h-3 w-3" /> Mulai Bekerja
                </p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedDriver.mulaiBekerja ? formatDisplayDate(selectedDriver.mulaiBekerja) : '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#EBF2FC] p-3.5">
                <p className="text-[11px] font-semibold text-[#003B99]">Lama Bekerja</p>
                <p className="text-xs font-extrabold text-[#0B5ED7] mt-1">
                  {calculateTenureLabel(selectedDriver.mulaiBekerja)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5 col-span-2 sm:col-span-3">
                <p className="text-[11px] font-semibold text-slate-500">Alamat</p>
                <p className="text-xs font-semibold text-[#0B1E45] mt-1">
                  {selectedDriver.alamat || '-'}
                </p>
              </div>
            </div>

            {/* Dokumen SIM & KTP */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DocumentPreviewCard label="Foto / Dokumen SIM" value={selectedDriver.fotoSim} />
              <DocumentPreviewCard label="Foto / Dokumen KTP" value={selectedDriver.fotoKtp} />
            </div>

            {/* Ringkasan Riwayat */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#EBF2FC] p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#0B5ED7] tabular-nums">
                  {driverDetailStats.insp.length > 0
                    ? `${driverDetailStats.insp[0].totalSkor}/18`
                    : '-'}
                </p>
                <p className="text-[11px] font-semibold text-slate-600 inline-flex items-center justify-center gap-1 mt-0.5">
                  <UserCheck className="h-3 w-3" /> Cek Terakhir
                </p>
              </div>
              <div className="rounded-2xl bg-[#EBF2FC] p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#0B5ED7] tabular-nums">
                  {driverDetailStats.evals.length > 0
                    ? `${driverDetailStats.evals[0].persentase}%`
                    : '-'}
                </p>
                <p className="text-[11px] font-semibold text-slate-600 inline-flex items-center justify-center gap-1 mt-0.5">
                  <Award className="h-3 w-3" /> Evaluasi
                </p>
              </div>
              <div className="rounded-2xl bg-orange-50 p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#F96B27] tabular-nums">
                  {driverDetailStats.accidents.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-600 inline-flex items-center justify-center gap-1 mt-0.5">
                  <AlertTriangle className="h-3 w-3" /> Insiden
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIdCardDriver(selectedDriver)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#082357] hover:bg-[#0B1E45] rounded-full transition-colors"
              >
                <IdCard className="h-4 w-4" />
                <span>Cetak / Download ID Card</span>
              </button>
              {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(selectedDriver)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Supir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next =
                          selectedDriver.statusSupir === 'AKTIF' ? 'NONAKTIF' : 'AKTIF';
                        onToggleStatus(selectedDriver, next);
                        setSelectedDriverId(null);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] rounded-full transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>
                        Set {selectedDriver.statusSupir === 'AKTIF' ? 'NONAKTIF' : 'AKTIF'}
                      </span>
                    </button>
                  </>
                )}
              {canDelete && onDeleteSupir && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDriver;
                    setSelectedDriverId(null);
                    onDeleteSupir(target);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold bg-red-50 hover:bg-red-600 text-red-700 hover:text-white rounded-full transition-colors ml-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {idCardDriver && (
        <DriverIdCardModal driver={idCardDriver} onClose={() => setIdCardDriver(null)} />
      )}
    </div>
  );
};
