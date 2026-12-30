import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  RefreshCw,
  Truck,
  ChevronUp,
  Pencil,
  Trash2,
  X,
  Wrench,
  ClipboardCheck,
  AlertTriangle,
  Gauge,
  Calendar,
  QrCode,
} from 'lucide-react';
import type { PortalData, VehicleRecord } from '../types/portal';
import { formatRupiah } from '../services/sheetsApi';
import { formatDisplayDate, getSimExpiryDays, toInputDateValue } from '../utils/driverUtils';
import { StatusText } from './StatusText';
import { VehicleQrModal } from './VehicleQrModal';

export interface VehiclePayload {
  noPolisi: string;
  noBody: string;
  merk: string;
  tipe: string;
  tahun: string;
  noRangka: string;
  noMesin?: string;
  masaBerlakuStnk?: string;
  masaBerlakuKir?: string;
  masaBerlakuKp?: string;
  kmTerakhir: number;
  statusKendaraan: 'AKTIF' | 'PERBAIKAN';
}

interface MasterArmadaViewProps {
  data: PortalData;
  canManage?: boolean;
  canDelete?: boolean;
  canSeeFinance?: boolean;
  onAddKendaraan: (payload: VehiclePayload) => void;
  onUpdateKendaraan?: (vehicle: VehicleRecord, payload: VehiclePayload) => void;
  onDeleteKendaraan?: (vehicle: VehicleRecord) => void;
  onToggleStatus: (vehicle: VehicleRecord, newStatus: 'AKTIF' | 'PERBAIKAN') => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const MasterArmadaView: React.FC<MasterArmadaViewProps> = ({
  data,
  canManage = true,
  canDelete = true,
  canSeeFinance = true,
  onAddKendaraan,
  onUpdateKendaraan,
  onDeleteKendaraan,
  onToggleStatus,
}) => {
  const [editingVehicle, setEditingVehicle] = useState<VehicleRecord | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [qrVehicle, setQrVehicle] = useState<VehicleRecord | null>(null);

  const [noPolisi, setNoPolisi] = useState('');
  const [noBody, setNoBody] = useState('');
  const [merk, setMerk] = useState('Toyota');
  const [tipe, setTipe] = useState('HiAce Commuter');
  const [tahun, setTahun] = useState('2024');
  const [noRangka, setNoRangka] = useState('');
  const [noMesin, setNoMesin] = useState('');
  const [masaBerlakuStnk, setMasaBerlakuStnk] = useState('');
  const [masaBerlakuKir, setMasaBerlakuKir] = useState('');
  const [masaBerlakuKp, setMasaBerlakuKp] = useState('');
  const [kmTerakhir, setKmTerakhir] = useState('0');
  const [statusKendaraan, setStatusKendaraan] = useState<'AKTIF' | 'PERBAIKAN'>('AKTIF');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'AKTIF' | 'PERBAIKAN'>('ALL');

  const selectedVehicle = useMemo(
    () => (selectedVehicleId ? data.kendaraan.find((v) => v.idKendaraan === selectedVehicleId) || null : null),
    [selectedVehicleId, data.kendaraan]
  );

  const resetForm = () => {
    setEditingVehicle(null);
    setNoPolisi('');
    setNoBody('');
    setMerk('Toyota');
    setTipe('HiAce Commuter');
    setTahun('2024');
    setNoRangka('');
    setNoMesin('');
    setMasaBerlakuStnk('');
    setMasaBerlakuKir('');
    setMasaBerlakuKp('');
    setKmTerakhir('0');
    setStatusKendaraan('AKTIF');
  };

  const handleStartEdit = (v: VehicleRecord) => {
    setEditingVehicle(v);
    setNoPolisi(v.noPolisi);
    setNoBody(v.noBody);
    setMerk(v.merk);
    setTipe(v.tipe);
    setTahun(v.tahun);
    setNoRangka(v.noRangka);
    setNoMesin(v.noMesin || '');
    setMasaBerlakuStnk(toInputDateValue(v.masaBerlakuStnk));
    setMasaBerlakuKir(toInputDateValue(v.masaBerlakuKir));
    setMasaBerlakuKp(toInputDateValue(v.masaBerlakuKp));
    setKmTerakhir(String(v.kmTerakhir || 0));
    setStatusKendaraan(v.statusKendaraan === 'PERBAIKAN' ? 'PERBAIKAN' : 'AKTIF');
    setSelectedVehicleId(null);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noBody.trim() || !noPolisi.trim()) return;
    const payload: VehiclePayload = {
      noPolisi: noPolisi.trim().toUpperCase(),
      noBody: noBody.trim().toUpperCase(),
      merk: merk.trim(),
      tipe: tipe.trim(),
      tahun: tahun.trim(),
      noRangka: noRangka.trim(),
      noMesin: noMesin.trim(),
      masaBerlakuStnk: masaBerlakuStnk ? formatDisplayDate(masaBerlakuStnk) : '',
      masaBerlakuKir: masaBerlakuKir ? formatDisplayDate(masaBerlakuKir) : '',
      masaBerlakuKp: masaBerlakuKp ? formatDisplayDate(masaBerlakuKp) : '',
      kmTerakhir: Number(kmTerakhir) || 0,
      statusKendaraan,
    };
    if (editingVehicle && onUpdateKendaraan) {
      onUpdateKendaraan(editingVehicle, payload);
    } else {
      onAddKendaraan(payload);
    }
    resetForm();
    setIsFormOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.kendaraan.filter((v) => {
      if (filter !== 'ALL' && v.statusKendaraan !== filter) return false;
      if (!q) return true;
      return (
        v.idKendaraan.toLowerCase().includes(q) ||
        v.noBody.toLowerCase().includes(q) ||
        v.noPolisi.toLowerCase().includes(q) ||
        v.merk.toLowerCase().includes(q) ||
        v.tipe.toLowerCase().includes(q) ||
        (v.noMesin || '').toLowerCase().includes(q)
      );
    });
  }, [data.kendaraan, search, filter]);

  const renderDocExpiryNote = (dateStr?: string) => {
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

  const activeCount = data.kendaraan.filter((v) => v.statusKendaraan === 'AKTIF').length;
  const repairCount = data.kendaraan.filter((v) => v.statusKendaraan === 'PERBAIKAN').length;

  const vehicleDetailStats = useMemo(() => {
    if (!selectedVehicle) return null;
    const key = selectedVehicle.noBody.trim().toUpperCase();
    const repairs = data.perbaikan.filter((r) => r.noBody.trim().toUpperCase() === key);
    const inspections = data.inspeksiMobil.filter((i) => i.noBody.trim().toUpperCase() === key);
    const accidents = data.kecelakaan.filter((k) => k.noBody.trim().toUpperCase() === key);
    const totalCost = repairs.reduce((sum, r) => sum + (Number(r.totalBiaya) || 0), 0);
    return {
      repairs: [...repairs].reverse(),
      inspections: [...inspections].reverse(),
      accidents: [...accidents].reverse(),
      totalCost,
    };
  }, [selectedVehicle, data.perbaikan, data.inspeksiMobil, data.kecelakaan]);

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-medium text-blue-100/80">Armada KPM Trans</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums">
            {data.kendaraan.length}{' '}
            <span className="text-sm font-sans font-semibold text-blue-100/80">Unit</span>
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-blue-100">
            <span className="text-emerald-300 font-bold">{activeCount} AKTIF</span> ·{' '}
            <span className="text-[#FFB088] font-bold">{repairCount} PERBAIKAN</span>
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleToggleForm}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-bold transition-all active:scale-95 shadow-sm whitespace-nowrap"
          >
            {isFormOpen ? <ChevronUp className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{isFormOpen ? 'Tutup Form' : 'Tambah Armada'}</span>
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
              {editingVehicle ? `Edit Armada ${editingVehicle.noBody}` : 'Tambah Unit Armada'}
            </h2>
            {editingVehicle && (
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="armada-nobody" className="block text-xs font-bold text-slate-700 mb-1.5">
                No Body
              </label>
              <input
                id="armada-nobody"
                type="text"
                value={noBody}
                onChange={(e) => setNoBody(e.target.value)}
                placeholder="KPM127"
                required
                className={`${INPUT_CLASS} uppercase`}
              />
            </div>
            <div>
              <label htmlFor="armada-nopol" className="block text-xs font-bold text-slate-700 mb-1.5">
                No Polisi
              </label>
              <input
                id="armada-nopol"
                type="text"
                value={noPolisi}
                onChange={(e) => setNoPolisi(e.target.value)}
                placeholder="B 1127 KPM"
                required
                className={`${INPUT_CLASS} uppercase`}
              />
            </div>
            <div>
              <label htmlFor="armada-merk" className="block text-xs font-bold text-slate-700 mb-1.5">
                Merk
              </label>
              <input
                id="armada-merk"
                type="text"
                value={merk}
                onChange={(e) => setMerk(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="armada-tipe" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tipe
              </label>
              <input
                id="armada-tipe"
                type="text"
                value={tipe}
                onChange={(e) => setTipe(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="armada-tahun" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tahun
              </label>
              <input
                id="armada-tahun"
                type="text"
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="armada-rangka" className="block text-xs font-bold text-slate-700 mb-1.5">
                No Rangka
              </label>
              <input
                id="armada-rangka"
                type="text"
                value={noRangka}
                onChange={(e) => setNoRangka(e.target.value)}
                placeholder="MHKM1BA3JNK..."
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="armada-mesin" className="block text-xs font-bold text-slate-700 mb-1.5">
                No Mesin
              </label>
              <input
                id="armada-mesin"
                type="text"
                value={noMesin}
                onChange={(e) => setNoMesin(e.target.value)}
                placeholder="1GD-FTV..."
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </div>
            <div>
              <label htmlFor="armada-stnk" className="block text-xs font-bold text-slate-700 mb-1.5">
                Masa Berlaku STNK
              </label>
              <input
                id="armada-stnk"
                type="date"
                value={masaBerlakuStnk}
                onChange={(e) => setMasaBerlakuStnk(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="armada-kir" className="block text-xs font-bold text-slate-700 mb-1.5">
                Masa Berlaku KIR
              </label>
              <input
                id="armada-kir"
                type="date"
                value={masaBerlakuKir}
                onChange={(e) => setMasaBerlakuKir(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="armada-kp" className="block text-xs font-bold text-slate-700 mb-1.5">
                Masa Berlaku KP
              </label>
              <input
                id="armada-kp"
                type="date"
                value={masaBerlakuKp}
                onChange={(e) => setMasaBerlakuKp(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="armada-km" className="block text-xs font-bold text-slate-700 mb-1.5">
                KM Terakhir
              </label>
              <input
                id="armada-km"
                type="number"
                min={0}
                value={kmTerakhir}
                onChange={(e) => setKmTerakhir(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="armada-status" className="block text-xs font-bold text-slate-700 mb-1.5">
                Status
              </label>
              <select
                id="armada-status"
                value={statusKendaraan}
                onChange={(e) => setStatusKendaraan(e.target.value as 'AKTIF' | 'PERBAIKAN')}
                className={INPUT_CLASS}
              >
                <option value="AKTIF">AKTIF</option>
                <option value="PERBAIKAN">PERBAIKAN</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingVehicle && (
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
              {editingVehicle ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>{editingVehicle ? 'Simpan Perubahan' : 'Simpan Armada'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#0B1E45]">
              Daftar Armada ({filtered.length} unit)
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Klik baris/kartu unit untuk melihat detail &amp; riwayat lengkap
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari No Body / Polisi..."
                className="w-full sm:w-52 min-h-[42px] pl-10 pr-3.5 py-2 text-xs bg-[#F3F7FD] rounded-full focus:bg-white focus:ring-2 focus:ring-[#0B5ED7]/20 focus:outline-none text-[#0B1E45]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F3F7FD] rounded-full">
              {(['ALL', 'AKTIF', 'PERBAIKAN'] as const).map((st) => (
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
              Belum ada data armada.
            </p>
          ) : (
            filtered.map((v) => {
              const nextStatus = v.statusKendaraan === 'AKTIF' ? 'PERBAIKAN' : 'AKTIF';
              return (
                <div
                  key={v.idKendaraan}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedVehicleId(v.idKendaraan)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedVehicleId(v.idKendaraan);
                    }
                  }}
                  className="py-4 space-y-3 cursor-pointer active:bg-[#F3F7FD]/70 -mx-4 px-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
                        <Truck className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#0B1E45] truncate">
                          {v.noBody} ·{' '}
                          <span className="font-mono font-semibold text-slate-600">{v.noPolisi}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {v.merk} {v.tipe} ({v.tahun}) · {v.kmTerakhir.toLocaleString('id-ID')} km
                        </p>
                        {(v.masaBerlakuStnk || v.masaBerlakuKir || v.masaBerlakuKp) && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono text-slate-600">
                            {v.masaBerlakuStnk && (
                              <span className="inline-flex items-center gap-1">
                                STNK: {formatDisplayDate(v.masaBerlakuStnk)} {renderDocExpiryNote(v.masaBerlakuStnk)}
                              </span>
                            )}
                            {v.masaBerlakuKir && (
                              <span className="inline-flex items-center gap-1">
                                KIR: {formatDisplayDate(v.masaBerlakuKir)} {renderDocExpiryNote(v.masaBerlakuKir)}
                              </span>
                            )}
                            {v.masaBerlakuKp && (
                              <span className="inline-flex items-center gap-1">
                                KP: {formatDisplayDate(v.masaBerlakuKp)} {renderDocExpiryNote(v.masaBerlakuKp)}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="mt-1">
                          <StatusText status={v.statusKendaraan} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-14 flex-wrap" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setQrVehicle(v)}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#082357] hover:bg-[#0B5ED7] text-white rounded-full transition-colors"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>QR</span>
                    </button>
                    {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => onToggleStatus(v, nextStatus)}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{nextStatus === 'AKTIF' ? 'Aktifkan' : 'Servis'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(v)}
                            aria-label={`Edit armada ${v.noBody}`}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-[11px] font-bold bg-[#F3F7FD] hover:bg-[#0B5ED7] text-[#0B1E45] hover:text-white rounded-full transition-colors"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        </>
                      )}
                    {canDelete && onDeleteKendaraan && (
                      <button
                        type="button"
                        onClick={() => onDeleteKendaraan(v)}
                        aria-label={`Hapus armada ${v.noBody}`}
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
                <th className="px-4 py-3.5 whitespace-nowrap">No Body</th>
                <th className="px-4 py-3.5 whitespace-nowrap">No Polisi</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Merk / Tipe</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Tahun</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">KM Terakhir</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Masa Berlaku</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-500">
                    Belum ada data armada.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const nextStatus = v.statusKendaraan === 'AKTIF' ? 'PERBAIKAN' : 'AKTIF';
                  return (
                    <tr
                      key={v.idKendaraan}
                      onClick={() => setSelectedVehicleId(v.idKendaraan)}
                      className="hover:bg-[#EBF2FC]/60 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                        {v.idKendaraan}
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-[#0B5ED7] whitespace-nowrap">
                        {v.noBody}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-700 whitespace-nowrap">
                        {v.noPolisi}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                        {v.merk} {v.tipe}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {v.tahun}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#0B1E45] font-semibold whitespace-nowrap">
                        {v.kmTerakhir.toLocaleString('id-ID')} km
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {v.masaBerlakuStnk || v.masaBerlakuKir || v.masaBerlakuKp ? (
                          <div className="space-y-0.5 text-[10px] font-mono text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <span className="font-sans font-bold text-slate-500 w-9">STNK</span>
                              <span>{v.masaBerlakuStnk ? formatDisplayDate(v.masaBerlakuStnk) : '-'}</span>
                              {renderDocExpiryNote(v.masaBerlakuStnk)}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-sans font-bold text-slate-500 w-9">KIR</span>
                              <span>{v.masaBerlakuKir ? formatDisplayDate(v.masaBerlakuKir) : '-'}</span>
                              {renderDocExpiryNote(v.masaBerlakuKir)}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-sans font-bold text-slate-500 w-9">KP</span>
                              <span>{v.masaBerlakuKp ? formatDisplayDate(v.masaBerlakuKp) : '-'}</span>
                              {renderDocExpiryNote(v.masaBerlakuKp)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={v.statusKendaraan} />
                      </td>
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQrVehicle(v)}
                            aria-label={`QR Code armada ${v.noBody}`}
                            title="Stiker QR Code Unit"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-[#082357] hover:bg-[#0B5ED7] text-white rounded-full transition-colors"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>QR</span>
                          </button>
                          {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onToggleStatus(v, nextStatus)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-colors"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  <span>{nextStatus === 'AKTIF' ? 'Aktifkan' : 'Servis'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(v)}
                                  aria-label={`Edit armada ${v.noBody}`}
                                  title="Edit armada"
                                  className="h-8 w-8 rounded-full bg-[#F3F7FD] hover:bg-[#0B5ED7] text-[#0B1E45] hover:text-white inline-flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          {canDelete && onDeleteKendaraan && (
                            <button
                              type="button"
                              onClick={() => onDeleteKendaraan(v)}
                              aria-label={`Hapus armada ${v.noBody}`}
                              title="Hapus armada"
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

      {/* Modal Detail Armada */}
      {selectedVehicle && vehicleDetailStats && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop"
          onClick={() => setSelectedVehicleId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Armada ${selectedVehicle.noBody}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[90vh] overflow-y-auto animate-kpm-sheet space-y-5"
          >
            <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#082357] to-[#0B5ED7] text-white flex items-center justify-center shrink-0">
                  <Truck className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-mono text-slate-500">{selectedVehicle.idKendaraan}</p>
                  <h2 className="text-xl font-extrabold text-[#0B1E45] truncate">
                    {selectedVehicle.noBody}{' '}
                    <span className="text-sm font-mono font-semibold text-slate-500">
                      · {selectedVehicle.noPolisi}
                    </span>
                  </h2>
                  <div className="mt-1">
                    <StatusText status={selectedVehicle.statusKendaraan} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicleId(null)}
                aria-label="Tutup detail armada"
                className="h-10 w-10 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] inline-flex items-center justify-center shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Spesifikasi */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Merk / Tipe</p>
                <p className="text-xs font-extrabold text-[#0B1E45] mt-1">
                  {selectedVehicle.merk} {selectedVehicle.tipe}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Tahun</p>
                <p className="text-xs font-mono font-extrabold text-[#0B1E45] mt-1">
                  {selectedVehicle.tahun || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                  <Gauge className="h-3 w-3" /> KM Terakhir
                </p>
                <p className="text-xs font-mono font-extrabold text-[#0B1E45] mt-1 tabular-nums">
                  {selectedVehicle.kmTerakhir.toLocaleString('id-ID')} km
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">No Rangka</p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1 break-all">
                  {selectedVehicle.noRangka || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">No Mesin</p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1 break-all">
                  {selectedVehicle.noMesin || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Tgl Input
                </p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedVehicle.tanggalInput || '-'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Masa Berlaku STNK</p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedVehicle.masaBerlakuStnk ? formatDisplayDate(selectedVehicle.masaBerlakuStnk) : '-'}
                </p>
                <div className="mt-0.5">{renderDocExpiryNote(selectedVehicle.masaBerlakuStnk)}</div>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Masa Berlaku KIR</p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedVehicle.masaBerlakuKir ? formatDisplayDate(selectedVehicle.masaBerlakuKir) : '-'}
                </p>
                <div className="mt-0.5">{renderDocExpiryNote(selectedVehicle.masaBerlakuKir)}</div>
              </div>
              <div className="rounded-2xl bg-[#F3F7FD] p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Masa Berlaku KP</p>
                <p className="text-xs font-mono font-bold text-[#0B1E45] mt-1">
                  {selectedVehicle.masaBerlakuKp ? formatDisplayDate(selectedVehicle.masaBerlakuKp) : '-'}
                </p>
                <div className="mt-0.5">{renderDocExpiryNote(selectedVehicle.masaBerlakuKp)}</div>
              </div>
            </div>

            {/* Ringkasan Operasional Unit */}
            <div className={`grid ${canSeeFinance ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} gap-2.5`}>
              <div className="rounded-2xl bg-[#EBF2FC] p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#0B5ED7] tabular-nums">
                  {vehicleDetailStats.repairs.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-600">Servis</p>
              </div>
              <div className="rounded-2xl bg-[#EBF2FC] p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#0B5ED7] tabular-nums">
                  {vehicleDetailStats.inspections.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-600">Cek Mobil</p>
              </div>
              <div className="rounded-2xl bg-orange-50 p-3 text-center">
                <p className="text-lg font-extrabold font-mono text-[#F96B27] tabular-nums">
                  {vehicleDetailStats.accidents.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-600">Insiden</p>
              </div>
              {canSeeFinance && (
                <div className="rounded-2xl bg-[#082357] p-3 text-center text-white">
                  <p className="text-xs sm:text-sm font-extrabold font-mono tabular-nums truncate">
                    {formatRupiah(vehicleDetailStats.totalCost)}
                  </p>
                  <p className="text-[11px] text-blue-200">Total Biaya</p>
                </div>
              )}
            </div>

            {/* Riwayat Perbaikan Terbaru */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold text-[#0B1E45] flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-[#0B5ED7]" />
                <span>Riwayat Perbaikan ({vehicleDetailStats.repairs.length})</span>
              </h3>
              {vehicleDetailStats.repairs.length === 0 ? (
                <p className="text-xs text-slate-500 rounded-2xl bg-[#F3F7FD] p-3.5">
                  Belum ada riwayat perbaikan untuk unit ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {vehicleDetailStats.repairs.slice(0, 5).map((r) => (
                    <div
                      key={r.idPerbaikan}
                      className="rounded-2xl bg-[#F3F7FD] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B1E45] truncate">
                          {r.jenisPerbaikan} · {r.namaBengkel || '-'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {r.tanggalMasuk} · {r.kmKendaraan.toLocaleString('id-ID')} km
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        {canSeeFinance && (
                          <p className="font-mono font-bold text-[#0B1E45]">
                            {formatRupiah(r.totalBiaya)}
                          </p>
                        )}
                        <StatusText status={r.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Riwayat Inspeksi & Insiden */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-[#0B1E45] flex items-center gap-1.5">
                  <ClipboardCheck className="h-3.5 w-3.5 text-[#0B5ED7]" />
                  <span>Inspeksi Mobil Terbaru</span>
                </h3>
                {vehicleDetailStats.inspections.length === 0 ? (
                  <p className="text-[11px] text-slate-500 rounded-2xl bg-[#F3F7FD] p-3">
                    Belum ada inspeksi.
                  </p>
                ) : (
                  vehicleDetailStats.inspections.slice(0, 3).map((ins) => (
                    <div key={ins.idInspeksi} className="rounded-2xl bg-[#F3F7FD] p-3 text-xs">
                      <p className="font-bold text-[#0B1E45]">{ins.mingguKe} · {ins.tanggal}</p>
                      <div className="mt-1">
                        <StatusText status={ins.hasilAkhir} />
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-[#0B1E45] flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#F96B27]" />
                  <span>Riwayat Kecelakaan</span>
                </h3>
                {vehicleDetailStats.accidents.length === 0 ? (
                  <p className="text-[11px] text-slate-500 rounded-2xl bg-[#F3F7FD] p-3">
                    Tidak ada catatan kecelakaan.
                  </p>
                ) : (
                  vehicleDetailStats.accidents.slice(0, 3).map((k) => (
                    <div key={k.idKecelakaan} className="rounded-2xl bg-orange-50/70 p-3 text-xs">
                      <p className="font-bold text-[#0B1E45] truncate">{k.lokasiKejadian}</p>
                      <p className="text-[11px] text-slate-600">{k.tanggalKejadian} · {k.namaSupir}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQrVehicle(selectedVehicle)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#082357] hover:bg-[#0B1E45] rounded-full transition-colors"
              >
                <QrCode className="h-4 w-4" />
                <span>Stiker QR Unit</span>
              </button>
              {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(selectedVehicle)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Armada</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next =
                          selectedVehicle.statusKendaraan === 'AKTIF' ? 'PERBAIKAN' : 'AKTIF';
                        onToggleStatus(selectedVehicle, next);
                        setSelectedVehicleId(null);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] rounded-full transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>
                        Set {selectedVehicle.statusKendaraan === 'AKTIF' ? 'PERBAIKAN' : 'AKTIF'}
                      </span>
                    </button>
                  </>
                )}
              {canDelete && onDeleteKendaraan && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedVehicle;
                    setSelectedVehicleId(null);
                    onDeleteKendaraan(target);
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

      {qrVehicle && (
        <VehicleQrModal vehicle={qrVehicle} onClose={() => setQrVehicle(null)} />
      )}
    </div>
  );
};
