import React, { useState } from 'react';
import { ClipboardCheck, FileCheck2 } from 'lucide-react';
import { INSPEKSI_MOBIL_ASPEK } from '../constants/schema';
import type { PortalData, VehicleInspectionRecord } from '../types/portal';
import { formatJakartaDate } from '../services/sheetsApi';
import { createSuratJalanFromVehicleInspection } from '../utils/qrAndCards';
import { StatusText } from './StatusText';
import { SuratJalanModal } from './SuratJalanModal';

interface InspeksiMobilViewProps {
  data: PortalData;
  defaultOfficer: string;
  initialNoBody?: string | null;
  onSubmitInspeksi: (payload: {
    tanggal: string;
    mingguKe: string;
    noBody: string;
    kmKendaraan: number;
    aspek: ('BAIK' | 'PERLU PERBAIKAN')[];
    petugas: string;
    keterangan: string;
  }) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const InspeksiMobilView: React.FC<InspeksiMobilViewProps> = ({
  data,
  defaultOfficer,
  initialNoBody = null,
  onSubmitInspeksi,
}) => {
  const matchedInit = initialNoBody
    ? data.kendaraan.find((v) => v.noBody.toUpperCase() === initialNoBody.toUpperCase())
    : undefined;
  const [tanggal, setTanggal] = useState(formatJakartaDate());
  const [mingguKe, setMingguKe] = useState('Minggu 1');
  const [noBody, setNoBody] = useState(matchedInit?.noBody || data.kendaraan[0]?.noBody || '');
  const [kmKendaraan, setKmKendaraan] = useState(
    String(matchedInit?.kmTerakhir ?? data.kendaraan[0]?.kmTerakhir ?? '')
  );
  const [selectedSjRec, setSelectedSjRec] = useState<VehicleInspectionRecord | null>(null);
  const [aspek, setAspek] = useState<('BAIK' | 'PERLU PERBAIKAN')[]>(
    Array(9).fill('BAIK')
  );
  const [petugas, setPetugas] = useState(defaultOfficer);
  const [keterangan, setKeterangan] = useState('');

  const selectedVehicle = data.kendaraan.find((v) => v.noBody === noBody);
  const issueCount = aspek.filter((a) => a === 'PERLU PERBAIKAN').length;
  const previewHasil = issueCount > 0 ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL';

  const handleVehicleChange = (body: string) => {
    setNoBody(body);
    const v = data.kendaraan.find((x) => x.noBody === body);
    if (v) setKmKendaraan(String(v.kmTerakhir));
  };

  const setAspekAt = (index: number, value: 'BAIK' | 'PERLU PERBAIKAN') => {
    setAspek((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noBody) return;
    onSubmitInspeksi({
      tanggal,
      mingguKe,
      noBody,
      kmKendaraan: Number(kmKendaraan) || 0,
      aspek,
      petugas,
      keterangan,
    });
    setAspek(Array(9).fill('BAIK'));
    setKeterangan('');
  };

  return (
    <div className="space-y-5">
      {/* Live Preview Header */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-medium text-blue-100/80">Inspeksi Mobil · 9 Aspek</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums">
            {9 - issueCount}/9{' '}
            <span className="text-sm font-sans font-semibold text-blue-100/80">Aspek Baik</span>
          </p>
        </div>
        <div
          className={`rounded-full px-4 py-2 font-bold text-xs ${
            issueCount > 0 ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
          }`}
        >
          {previewHasil}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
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
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Minggu Ke</label>
            <select
              value={mingguKe}
              onChange={(e) => setMingguKe(e.target.value)}
              className={INPUT_CLASS}
            >
              {['Minggu 1', 'Minggu 2', 'Minggu 3', 'Minggu 4', 'Minggu 5'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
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
                  {v.noBody} — {v.noPolisi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">No Polisi</label>
            <input
              type="text"
              value={selectedVehicle?.noPolisi || '-'}
              readOnly
              className="w-full min-h-[44px] rounded-2xl bg-[#EBF2FC]/70 px-3.5 py-2.5 text-sm font-mono text-[#003B99]"
            />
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
        </div>

        {/* 9 Aspects Touch Checklist */}
        <div className="border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-xs font-extrabold text-[#0B1E45]">
              9 Aspek Pemeriksaan Fisik &amp; Dokumen
            </h3>
            <button
              type="button"
              onClick={() => setAspek(Array(9).fill('BAIK'))}
              className="min-h-[34px] px-3.5 py-1 rounded-full bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white text-xs font-bold transition-colors"
            >
              Set Semua BAIK
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {INSPEKSI_MOBIL_ASPEK.map((label, idx) => (
              <div
                key={label}
                className="flex flex-col justify-between gap-3 rounded-2xl bg-[#F3F7FD] p-4"
              >
                <p className="text-xs font-bold text-[#0B1E45]">
                  <span className="font-mono text-[#0B5ED7] mr-1.5">{idx + 1}.</span>
                  {label}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAspekAt(idx, 'BAIK')}
                    className={`min-h-[42px] px-3 py-2 text-xs font-bold rounded-full transition-all active:scale-95 ${
                      aspek[idx] === 'BAIK'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 hover:text-[#0B1E45]'
                    }`}
                  >
                    BAIK
                  </button>
                  <button
                    type="button"
                    onClick={() => setAspekAt(idx, 'PERLU PERBAIKAN')}
                    className={`min-h-[42px] px-3 py-2 text-xs font-bold rounded-full transition-all active:scale-95 ${
                      aspek[idx] === 'PERLU PERBAIKAN'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 hover:text-[#0B1E45]'
                    }`}
                  >
                    PERLU PERBAIKAN
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Petugas Inspeksi</label>
            <input
              type="text"
              value={petugas}
              onChange={(e) => setPetugas(e.target.value)}
              required
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan / Temuan</label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan pemeriksaan atau temuan"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Simpan Inspeksi Mobil</span>
          </button>
        </div>
      </form>

      {/* Riwayat Inspeksi Mobil */}
      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-sm font-extrabold text-[#0B1E45]">
            Riwayat Inspeksi Mobil ({data.inspeksiMobil.length})
          </h3>
        </div>

        <div className="md:hidden divide-y divide-slate-100 px-4">
          {data.inspeksiMobil.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada riwayat inspeksi mobil.
            </p>
          ) : (
            [...data.inspeksiMobil].reverse().map((rec) => {
              const baikCount = rec.aspek.filter((a) => a === 'BAIK').length;
              return (
                <div key={rec.idInspeksi} className="py-4 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center font-mono text-xs font-extrabold shrink-0">
                      {baikCount}/9
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0B1E45] truncate">
                        {rec.noBody} · {rec.mingguKe}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {rec.tanggal} · {rec.kmKendaraan.toLocaleString('id-ID')} km · {rec.petugas}
                      </p>
                      {rec.keterangan && (
                        <p className="text-xs text-slate-600 truncate mt-1">{rec.keterangan}</p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <StatusText status={rec.hasilAkhir} />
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
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F7FD] text-xs font-bold text-slate-600">
                <th className="px-4 py-3.5 whitespace-nowrap">ID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Tanggal / Minggu</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Unit / No Polisi</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">KM</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-center">Aspek Baik</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Hasil Akhir</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Petugas</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Keterangan</th>
                <th className="px-4 py-3.5 whitespace-nowrap text-right">Surat Jalan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.inspeksiMobil.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-500">
                    Belum ada riwayat inspeksi mobil.
                  </td>
                </tr>
              ) : (
                [...data.inspeksiMobil].reverse().map((rec) => {
                  const baikCount = rec.aspek.filter((a) => a === 'BAIK').length;
                  return (
                    <tr key={rec.idInspeksi} className="hover:bg-[#F3F7FD]/70">
                      <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                        {rec.idInspeksi}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[#0B1E45]">{rec.tanggal}</div>
                        <div className="text-[11px] text-slate-500">{rec.mingguKe}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-extrabold text-[#0B1E45]">{rec.noBody}</div>
                        <div className="font-mono text-[11px] text-slate-500">{rec.noPolisi}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {rec.kmKendaraan.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold tabular-nums whitespace-nowrap">
                        {baikCount}/9
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusText status={rec.hasilAkhir} />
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedSjRec && (
        <SuratJalanModal
          suratJalan={createSuratJalanFromVehicleInspection(
            selectedSjRec,
            data.kendaraan.find((v) => v.noBody.toUpperCase() === selectedSjRec.noBody.toUpperCase())
          )}
          onClose={() => setSelectedSjRec(null)}
        />
      )}
    </div>
  );
};
