import React, { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  Plus,
  Wrench,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react';
import type { PortalData, RepairRecord } from '../types/portal';
import { formatJakartaDate, formatRupiah } from '../services/sheetsApi';
import { StatusText } from './StatusText';
import { DriveUploadField } from './DriveUploadField';

interface PerbaikanViewProps {
  data: PortalData;
  onAddPerbaikan: (payload: {
    tanggalMasuk: string;
    noBody: string;
    kmKendaraan: number;
    jenisPerbaikan: string;
    keluhan: string;
    kerusakan: string;
    tindakan: string;
    namaBengkel: string;
    biayaSparepart: number;
    biayaJasa: number;
    status: 'PROSES' | 'SELESAI';
    linkDokumentasi: string;
    keterangan: string;
  }) => void;
  onCompletePerbaikan: (repair: RepairRecord) => void;
  onUploadEvidence: (file: File, category: string, onSuccessUrl: (url: string) => void) => void;
  isUploadingDrive?: boolean;
}

const JENIS_PERBAIKAN_OPTIONS = [
  'Servis Berkala',
  'Sistem Rem & Ban',
  'Mesin & Pendingin',
  'Kelistrikan & Accu',
  'AC & Kabin',
  'Kaki-kaki & Suspensi',
  'Body & Cat',
  'Transmisi & Kopling',
  'Lainnya',
];

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const PerbaikanView: React.FC<PerbaikanViewProps> = ({
  data,
  onAddPerbaikan,
  onCompletePerbaikan,
  onUploadEvidence,
  isUploadingDrive = false,
}) => {
  const [tanggalMasuk, setTanggalMasuk] = useState(formatJakartaDate());
  const [noBody, setNoBody] = useState(data.kendaraan[0]?.noBody || '');
  const [kmKendaraan, setKmKendaraan] = useState(
    String(data.kendaraan[0]?.kmTerakhir || '')
  );
  const [jenisPerbaikan, setJenisPerbaikan] = useState(JENIS_PERBAIKAN_OPTIONS[0]);
  const [keluhan, setKeluhan] = useState('');
  const [kerusakan, setKerusakan] = useState('');
  const [tindakan, setTindakan] = useState('');
  const [namaBengkel, setNamaBengkel] = useState('');
  const [biayaSparepart, setBiayaSparepart] = useState('0');
  const [biayaJasa, setBiayaJasa] = useState('0');
  const [status, setStatus] = useState<'PROSES' | 'SELESAI'>('PROSES');
  const [linkDokumentasi, setLinkDokumentasi] = useState('');
  const [keterangan, setKeterangan] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PROSES' | 'SELESAI'>('ALL');

  const estimatedTotal = (Number(biayaSparepart) || 0) + (Number(biayaJasa) || 0);

  const handleVehicleChange = (selectedBody: string) => {
    setNoBody(selectedBody);
    const v = data.kendaraan.find((x) => x.noBody === selectedBody);
    if (v) setKmKendaraan(String(v.kmTerakhir));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noBody) return;
    onAddPerbaikan({
      tanggalMasuk,
      noBody,
      kmKendaraan: Number(kmKendaraan) || 0,
      jenisPerbaikan,
      keluhan,
      kerusakan,
      tindakan,
      namaBengkel,
      biayaSparepart: Number(biayaSparepart) || 0,
      biayaJasa: Number(biayaJasa) || 0,
      status,
      linkDokumentasi,
      keterangan,
    });
    setKeluhan('');
    setKerusakan('');
    setTindakan('');
    setBiayaSparepart('0');
    setBiayaJasa('0');
    setLinkDokumentasi('');
    setKeterangan('');
  };

  const filteredRepairs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.perbaikan]
      .reverse()
      .filter((r) => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.idPerbaikan.toLowerCase().includes(q) ||
          r.noBody.toLowerCase().includes(q) ||
          r.jenisPerbaikan.toLowerCase().includes(q) ||
          r.keluhan.toLowerCase().includes(q) ||
          r.namaBengkel.toLowerCase().includes(q)
        );
      });
  }, [data.perbaikan, search, statusFilter]);

  const totalCostFiltered = useMemo(
    () => filteredRepairs.reduce((s, r) => s + r.totalBiaya, 0),
    [filteredRepairs]
  );

  return (
    <div className="space-y-5">
      {/* Royal Blue Summary Header */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-medium text-blue-100/80">Total Biaya Riwayat</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-white">
            {formatRupiah(totalCostFiltered)}
          </p>
          <p className="mt-1 text-xs text-blue-100 font-mono tabular-nums">
            <span className="text-[#FFB088] font-bold">
              {data.perbaikan.filter((r) => r.status === 'PROSES').length} proses
            </span>{' '}
            · {data.perbaikan.length} total servis
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsFormOpen((v) => !v)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-bold transition-all active:scale-95 shadow-sm whitespace-nowrap"
        >
          {isFormOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <span>{isFormOpen ? 'Tutup Form' : 'Input Perbaikan'}</span>
        </button>
      </div>

      {/* Form Input Perbaikan */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5 animate-kpm-enter"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="text-base font-extrabold text-[#0B1E45]">Input Perbaikan Armada</h2>
            <div className="rounded-2xl bg-[#EBF2FC] px-4 py-2 text-right">
              <p className="text-[11px] font-semibold text-[#003B99]">Estimasi Total</p>
              <p className="text-base font-extrabold text-[#0B1E45] font-mono tabular-nums">
                {formatRupiah(estimatedTotal)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Masuk</label>
              <input
                type="text"
                value={tanggalMasuk}
                onChange={(e) => setTanggalMasuk(e.target.value)}
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Unit Armada</label>
              <select
                value={noBody}
                onChange={(e) => handleVehicleChange(e.target.value)}
                required
                className={INPUT_CLASS}
              >
                <option value="">-- Pilih Armada --</option>
                {data.kendaraan.map((v) => (
                  <option key={v.idKendaraan} value={v.noBody}>
                    {v.noBody} — {v.noPolisi} ({v.statusKendaraan})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">KM Kendaraan</label>
              <input
                type="number"
                min={0}
                value={kmKendaraan}
                onChange={(e) => setKmKendaraan(e.target.value)}
                required
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Jenis Perbaikan</label>
              <select
                value={jenisPerbaikan}
                onChange={(e) => setJenisPerbaikan(e.target.value)}
                className={INPUT_CLASS}
              >
                {JENIS_PERBAIKAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Keluhan</label>
              <input
                type="text"
                value={keluhan}
                onChange={(e) => setKeluhan(e.target.value)}
                placeholder="Contoh: Rem berbunyi saat deselerasi"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Kerusakan</label>
              <input
                type="text"
                value={kerusakan}
                onChange={(e) => setKerusakan(e.target.value)}
                placeholder="Contoh: Kampas rem depan menipis"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Tindakan</label>
              <input
                type="text"
                value={tindakan}
                onChange={(e) => setTindakan(e.target.value)}
                placeholder="Contoh: Penggantian kampas rem set depan"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Bengkel</label>
              <input
                type="text"
                value={namaBengkel}
                onChange={(e) => setNamaBengkel(e.target.value)}
                placeholder="Bengkel Internal / Rekanan"
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PROSES' | 'SELESAI')}
                className={INPUT_CLASS}
              >
                <option value="PROSES">PROSES</option>
                <option value="SELESAI">SELESAI</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Biaya Sparepart (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={biayaSparepart}
                onChange={(e) => setBiayaSparepart(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Biaya Jasa (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={biayaJasa}
                onChange={(e) => setBiayaJasa(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <DriveUploadField
                label="Bukti Dokumentasi"
                value={linkDokumentasi}
                onChange={setLinkDokumentasi}
                category="PERBAIKAN"
                isUploading={isUploadingDrive}
                onRequestUpload={onUploadEvidence}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan</label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Catatan tambahan (opsional)"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98] shadow-sm whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan Perbaikan</span>
            </button>
          </div>
        </form>
      )}

      {/* Riwayat Perbaikan */}
      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-[#0B1E45]">
            Riwayat Perbaikan ({filteredRepairs.length})
          </h3>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID, unit, bengkel..."
                className="w-full sm:w-56 min-h-[42px] pl-10 pr-3.5 py-2 text-xs bg-[#F3F7FD] rounded-full focus:bg-white focus:ring-2 focus:ring-[#0B5ED7]/20 focus:outline-none text-[#0B1E45]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F3F7FD] rounded-full">
              {(['ALL', 'PROSES', 'SELESAI'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`flex-1 sm:flex-none min-h-[34px] px-3.5 py-1 text-xs font-bold rounded-full transition-all whitespace-nowrap ${
                    statusFilter === st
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

        {/* Mobile Card Feed (< md) */}
        <div className="md:hidden divide-y divide-slate-100 px-4">
          {filteredRepairs.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada data perbaikan.
            </p>
          ) : (
            filteredRepairs.map((r) => (
              <div key={r.idPerbaikan} className="py-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0B1E45] truncate">
                        {r.noBody} · {r.jenisPerbaikan}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        {r.idPerbaikan} · {r.tanggalMasuk} · {r.kmKendaraan.toLocaleString('id-ID')} km
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold font-mono tabular-nums text-[#0B1E45]">
                      {formatRupiah(r.totalBiaya)}
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <StatusText status={r.status} />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-600 pl-14 leading-relaxed">
                  {r.keluhan} · <span className="font-semibold text-[#0B1E45]">{r.namaBengkel}</span>
                </p>
                <div className="pl-14 pt-1 flex flex-wrap items-center gap-2">
                  {r.status !== 'SELESAI' && (
                    <button
                      type="button"
                      onClick={() => onCompletePerbaikan(r)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Tandai Selesai</span>
                    </button>
                  )}
                  {r.linkDokumentasi && r.linkDokumentasi.startsWith('http') && (
                    <a
                      href={r.linkDokumentasi}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-bold text-[#003B99] bg-[#EBF2FC] hover:bg-[#dce8fa] rounded-full transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Bukti</span>
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F7FD] text-xs font-bold text-slate-600">
                <th className="px-4 py-3.5 whitespace-nowrap">ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Unit / KM</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Jenis &amp; Keluhan</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Bengkel</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Total Biaya</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRepairs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    Belum ada data perbaikan.
                  </td>
                </tr>
              ) : (
                filteredRepairs.map((r) => (
                  <tr key={r.idPerbaikan} className="hover:bg-[#F3F7FD]/70 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                      {r.idPerbaikan}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <div>{r.tanggalMasuk}</div>
                      {r.tanggalSelesai && (
                        <div className="text-[11px] text-emerald-700">Selesai: {r.tanggalSelesai}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-extrabold text-[#0B1E45]">{r.noBody}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {r.kmKendaraan.toLocaleString('id-ID')} km
                      </div>
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      <div className="font-bold text-[#0B1E45]">{r.jenisPerbaikan}</div>
                      <div className="text-slate-500 truncate">{r.keluhan}</div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{r.namaBengkel}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-extrabold text-[#0B1E45] tabular-nums whitespace-nowrap">
                      {formatRupiah(r.totalBiaya)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusText status={r.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {r.linkDokumentasi && r.linkDokumentasi.startsWith('http') && (
                          <a
                            href={r.linkDokumentasi}
                            target="_blank"
                            rel="noreferrer"
                            title="Buka bukti di Google Drive"
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-[#003B99] bg-[#EBF2FC] hover:bg-[#dce8fa] rounded-full transition-colors"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Bukti</span>
                          </a>
                        )}
                        {r.status !== 'SELESAI' ? (
                          <button
                            type="button"
                            onClick={() => onCompletePerbaikan(r)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Selesai</span>
                          </button>
                        ) : (
                          !r.linkDokumentasi && <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
