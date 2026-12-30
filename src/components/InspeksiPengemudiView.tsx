import React, { useState } from 'react';
import { FileCheck2, UserCheck } from 'lucide-react';
import { INSPEKSI_PENGEMUDI_PARAMS } from '../constants/schema';
import type { DriverInspectionRecord, PortalData } from '../types/portal';
import { formatJakartaDate } from '../services/sheetsApi';
import { createSuratJalanFromDriverInspection } from '../utils/qrAndCards';
import { StatusText } from './StatusText';
import { SuratJalanModal } from './SuratJalanModal';

interface InspeksiPengemudiViewProps {
  data: PortalData;
  defaultOfficer: string;
  onSubmitInspeksi: (payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    petugas: string;
    keterangan: string;
  }) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const InspeksiPengemudiView: React.FC<InspeksiPengemudiViewProps> = ({
  data,
  defaultOfficer,
  onSubmitInspeksi,
}) => {
  const [tanggal, setTanggal] = useState(formatJakartaDate());
  const [idSupir, setIdSupir] = useState(data.supir[0]?.idSupir || '');
  const [parameter, setParameter] = useState<('YA' | 'TIDAK')[]>(Array(18).fill('YA'));
  const [petugas, setPetugas] = useState(defaultOfficer);
  const [keterangan, setKeterangan] = useState('');
  const [selectedSjRec, setSelectedSjRec] = useState<DriverInspectionRecord | null>(null);

  const selectedDriver = data.supir.find((d) => d.idSupir === idSupir);
  const skor = parameter.filter((p) => p === 'YA').length;
  const previewStatus =
    skor === 18
      ? 'SIAP OPERASIONAL'
      : skor >= 15
      ? 'CATATAN RINGAN'
      : 'PERLU PEMERIKSAAN';

  const setParamAt = (idx: number, val: 'YA' | 'TIDAK') => {
    setParameter((prev) => prev.map((v, i) => (i === idx ? val : v)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!idSupir || !selectedDriver) return;
    onSubmitInspeksi({
      tanggal,
      idSupir,
      namaSupir: selectedDriver.namaSupir,
      parameter,
      petugas,
      keterangan,
    });
    setParameter(Array(18).fill('YA'));
    setKeterangan('');
  };

  return (
    <div className="space-y-5">
      {/* Live Score Royal Blue Banner */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-medium text-blue-100/80">Inspeksi Pengemudi · 18 Parameter</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums">
            {skor}/18{' '}
            <span className="text-sm font-sans font-semibold text-blue-100/80">Skor Kelaikan</span>
          </p>
        </div>
        <div
          className={`rounded-full px-4 py-2 font-bold text-xs ${
            skor === 18
              ? 'bg-emerald-500 text-white'
              : skor >= 15
              ? 'bg-[#F96B27] text-white'
              : 'bg-red-500 text-white'
          }`}
        >
          {previewStatus}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal</label>
            <input
              type="text"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              required
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Supir</label>
            <select
              value={idSupir}
              onChange={(e) => setIdSupir(e.target.value)}
              required
              className={INPUT_CLASS}
            >
              <option value="">-- Pilih Pengemudi --</option>
              {data.supir.map((d) => (
                <option key={d.idSupir} value={d.idSupir}>
                  {d.idSupir} — {d.namaSupir} ({d.statusSupir})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Petugas Pemeriksa</label>
            <input
              type="text"
              value={petugas}
              onChange={(e) => setPetugas(e.target.value)}
              required
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">
              18 Parameter Kesehatan, Kesiapan &amp; Kerapian
            </h3>
            <button
              type="button"
              onClick={() => setParameter(Array(18).fill('YA'))}
              className="min-h-[34px] px-3.5 py-1 rounded-full bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              Semua YA
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {INSPEKSI_PENGEMUDI_PARAMS.map((label, idx) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#F3F7FD] px-4 py-3"
              >
                <p className="text-xs font-semibold text-[#0B1E45] leading-snug">
                  <span className="font-mono text-[#0B5ED7] mr-1.5">{idx + 1}.</span>
                  {label}
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setParamAt(idx, 'YA')}
                    className={`min-h-[38px] min-w-[46px] px-3 py-1.5 text-xs font-bold rounded-full transition-all active:scale-95 ${
                      parameter[idx] === 'YA'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    YA
                  </button>
                  <button
                    type="button"
                    onClick={() => setParamAt(idx, 'TIDAK')}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-bold rounded-full transition-all active:scale-95 ${
                      parameter[idx] === 'TIDAK'
                        ? 'bg-red-600 text-white'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    TIDAK
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan</label>
          <input
            type="text"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Catatan pemeriksaan pengemudi"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <UserCheck className="h-4 w-4" />
            <span>Simpan Inspeksi Pengemudi</span>
          </button>
        </div>
      </form>

      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-sm font-extrabold text-[#0B1E45]">
            Riwayat Inspeksi Pengemudi ({data.inspeksiPengemudi.length})
          </h3>
        </div>

        <div className="md:hidden divide-y divide-slate-100 px-4">
          {data.inspeksiPengemudi.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada riwayat inspeksi pengemudi.
            </p>
          ) : (
            [...data.inspeksiPengemudi].reverse().map((rec) => (
              <div key={rec.idInspeksi} className="py-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center font-mono text-xs font-extrabold shrink-0">
                    {rec.totalSkor}/18
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#0B1E45] truncate">{rec.namaSupir}</p>
                    <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                      {rec.idInspeksi} · {rec.tanggal} · {rec.petugas}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1.5">
                  <StatusText status={rec.statusKelaikan} />
                  <button
                    type="button"
                    onClick={() => setSelectedSjRec(rec)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#082357] hover:bg-[#0B5ED7] text-white text-[10px] font-bold transition-colors"
                  >
                    <FileCheck2 className="h-3 w-3" />
                    <span>Surat Jalan</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F7FD] text-xs font-bold text-slate-600">
                <th className="px-4 py-3.5 whitespace-nowrap">ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Pengemudi</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-center">Skor</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status Kelaikan</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Petugas</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Keterangan</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Surat Jalan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.inspeksiPengemudi.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    Belum ada riwayat inspeksi pengemudi.
                  </td>
                </tr>
              ) : (
                [...data.inspeksiPengemudi].reverse().map((rec) => (
                  <tr key={rec.idInspeksi} className="hover:bg-[#F3F7FD]/70">
                    <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                      {rec.idInspeksi}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {rec.tanggal}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-extrabold text-[#0B1E45]">{rec.namaSupir}</span>
                      <span className="ml-1.5 font-mono text-[11px] text-slate-500">({rec.idSupir})</span>
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono font-bold tabular-nums text-[#0B1E45] whitespace-nowrap">
                      {rec.totalSkor}/18
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusText status={rec.statusKelaikan} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{rec.petugas}</td>
                    <td className="px-4 py-3.5 text-slate-600 max-w-xs truncate">
                      {rec.keterangan || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedSjRec(rec)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#082357] hover:bg-[#0B5ED7] text-white text-[11px] font-bold transition-colors"
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        <span>Surat Jalan</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedSjRec && (
        <SuratJalanModal
          suratJalan={createSuratJalanFromDriverInspection(
            selectedSjRec,
            data.supir.find((d) => d.idSupir === selectedSjRec.idSupir)
          )}
          onClose={() => setSelectedSjRec(null)}
        />
      )}
    </div>
  );
};
