import React, { useMemo, useState } from 'react';
import {
  Plus,
  AlertTriangle,
  FileSearch,
  Scale,
  CreditCard,
  ExternalLink,
} from 'lucide-react';
import type { PortalData } from '../types/portal';
import { formatJakartaDate, formatRupiah } from '../services/sheetsApi';
import { StatusText } from './StatusText';
import { DriveUploadField } from './DriveUploadField';

interface KecelakaanViewProps {
  data: PortalData;
  defaultOfficer: string;
  onAddKecelakaan: (payload: {
    tanggalKejadian: string;
    noBody: string;
    namaSupir: string;
    lokasiKejadian: string;
    kronologiKejadian: string;
    jenisKecelakaan: string;
    kerusakanKendaraan: string;
    kerusakanPihakKetiga: string;
    estimasiBiaya: number;
    statusInvestigasi: string;
    linkDokumentasi: string;
    keterangan: string;
  }) => void;
  onAddInvestigasi: (payload: {
    idKecelakaan: string;
    tanggalInvestigasi: string;
    petugasInvestigasi: string;
    faktaKejadian: string;
    buktiPendukung: string;
    keteranganSupir: string;
    keteranganSaksi: string;
    hasilInvestigasi: string;
    faktorPenyebab: string;
    rekomendasi: string;
    linkDokumen: string;
  }) => void;
  onAddTanggungJawab: (payload: {
    idKecelakaan: string;
    idSupir: string;
    tanggalKeputusan: string;
    hasilPenetapan: string;
    pihakBertanggungJawab: string;
    persentaseTanggungJawab: number;
    nilaiTanggungJawab: number;
    alasanPenetapan: string;
    statusKesepakatan: string;
    linkBeritaAcara: string;
    keterangan: string;
  }) => void;
  onAddPembayaran: (payload: {
    idTanggungJawab: string;
    tanggalPembayaran: string;
    jumlahPembayaran: number;
    metodePembayaran: string;
    buktiPembayaran: string;
    penerimaPembayaran: string;
    keterangan: string;
  }) => void;
  onUploadEvidence: (file: File, category: string, onSuccessUrl: (url: string) => void) => void;
  isUploadingDrive?: boolean;
}

type SubTab = 'kecelakaan' | 'investigasi' | 'tanggung_jawab' | 'pembayaran';

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const KecelakaanView: React.FC<KecelakaanViewProps> = ({
  data,
  defaultOfficer,
  onAddKecelakaan,
  onAddInvestigasi,
  onAddTanggungJawab,
  onAddPembayaran,
  onUploadEvidence,
  isUploadingDrive = false,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('kecelakaan');

  const [kclForm, setKclForm] = useState({
    tanggalKejadian: formatJakartaDate(),
    noBody: data.kendaraan[0]?.noBody || '',
    namaSupir: data.supir[0]?.namaSupir || '',
    lokasiKejadian: '',
    kronologiKejadian: '',
    jenisKecelakaan: 'Tabrakan Ringan',
    kerusakanKendaraan: '',
    kerusakanPihakKetiga: '-',
    estimasiBiaya: '0',
    statusInvestigasi: 'MENUNGGU INVESTIGASI',
    linkDokumentasi: '',
    keterangan: '',
  });

  const [invForm, setInvForm] = useState({
    idKecelakaan: data.kecelakaan[0]?.idKecelakaan || '',
    tanggalInvestigasi: formatJakartaDate(),
    petugasInvestigasi: defaultOfficer,
    faktaKejadian: '',
    buktiPendukung: '',
    keteranganSupir: '',
    keteranganSaksi: '',
    hasilInvestigasi: '',
    faktorPenyebab: 'Human Error',
    rekomendasi: '',
    linkDokumen: '',
  });

  const [tjForm, setTjForm] = useState({
    idKecelakaan: data.kecelakaan[0]?.idKecelakaan || '',
    idSupir: data.supir[0]?.idSupir || '',
    tanggalKeputusan: formatJakartaDate(),
    hasilPenetapan: 'Tanggung Jawab Bersama',
    pihakBertanggungJawab: 'Supir & Perusahaan',
    persentaseTanggungJawab: '50',
    nilaiTanggungJawab: '0',
    alasanPenetapan: '',
    statusKesepakatan: 'SEPAKAT',
    linkBeritaAcara: '',
    keterangan: '',
  });

  const [byrForm, setByrForm] = useState({
    idTanggungJawab: data.tanggungJawab[0]?.idTanggungJawab || '',
    tanggalPembayaran: formatJakartaDate(),
    jumlahPembayaran: '0',
    metodePembayaran: 'Potong Gaji / Transfer',
    buktiPembayaran: '',
    penerimaPembayaran: 'Keuangan KPM Trans',
    keterangan: '',
  });

  const paymentSummary = useMemo(() => {
    const tj = data.tanggungJawab.find((t) => t.idTanggungJawab === byrForm.idTanggungJawab);
    const totalNilai = tj?.nilaiTanggungJawab || 0;
    const prevPaid = data.pembayaran
      .filter((p) => p.idTanggungJawab === byrForm.idTanggungJawab)
      .reduce((s, p) => s + p.jumlahPembayaran, 0);
    const newPay = Number(byrForm.jumlahPembayaran) || 0;
    const sisaSetelahBayar = Math.max(0, totalNilai - (prevPaid + newPay));
    return { totalNilai, prevPaid, sisaSetelahBayar };
  }, [byrForm.idTanggungJawab, byrForm.jumlahPembayaran, data.tanggungJawab, data.pembayaran]);

  return (
    <div className="space-y-5">
      {/* Horizontal Pill Sub-navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'kecelakaan', label: `Kecelakaan (${data.kecelakaan.length})`, icon: AlertTriangle },
          { id: 'investigasi', label: `Investigasi (${data.investigasi.length})`, icon: FileSearch },
          { id: 'tanggung_jawab', label: `Tanggung Jawab (${data.tanggungJawab.length})`, icon: Scale },
          { id: 'pembayaran', label: `Pembayaran (${data.pembayaran.length})`, icon: CreditCard },
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as SubTab)}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-bold rounded-full transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#0B5ED7] text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:text-[#0B1E45]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. LAPORAN KECELAKAAN */}
      {subTab === 'kecelakaan' && (
        <div key="kecelakaan" className="space-y-5 animate-kpm-enter">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAddKecelakaan({
                ...kclForm,
                estimasiBiaya: Number(kclForm.estimasiBiaya) || 0,
              });
              setKclForm((p) => ({
                ...p,
                lokasiKejadian: '',
                kronologiKejadian: '',
                kerusakanKendaraan: '',
                estimasiBiaya: '0',
                linkDokumentasi: '',
                keterangan: '',
              }));
            }}
            className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#0B1E45] border-b border-slate-100 pb-3">
              Laporan Kecelakaan
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Kejadian</label>
                <input
                  type="text"
                  value={kclForm.tanggalKejadian}
                  onChange={(e) => setKclForm({ ...kclForm, tanggalKejadian: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Unit Armada</label>
                <select
                  value={kclForm.noBody}
                  onChange={(e) => setKclForm({ ...kclForm, noBody: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih Unit --</option>
                  {data.kendaraan.map((v) => (
                    <option key={v.idKendaraan} value={v.noBody}>
                      {v.noBody} ({v.noPolisi})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Supir</label>
                <select
                  value={kclForm.namaSupir}
                  onChange={(e) => setKclForm({ ...kclForm, namaSupir: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih Supir --</option>
                  {data.supir.map((d) => (
                    <option key={d.idSupir} value={d.namaSupir}>
                      {d.namaSupir} ({d.idSupir})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Jenis Kecelakaan</label>
                <select
                  value={kclForm.jenisKecelakaan}
                  onChange={(e) => setKclForm({ ...kclForm, jenisKecelakaan: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="Tabrakan Ringan">Tabrakan Ringan</option>
                  <option value="Tabrakan Berat">Tabrakan Berat</option>
                  <option value="Laka Tunggal">Laka Tunggal</option>
                  <option value="Serempetan">Serempetan</option>
                  <option value="Insiden Parkir">Insiden Parkir</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Lokasi Kejadian</label>
                <input
                  type="text"
                  value={kclForm.lokasiKejadian}
                  onChange={(e) => setKclForm({ ...kclForm, lokasiKejadian: e.target.value })}
                  required
                  placeholder="KM Tol / Ruas Jalan"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Estimasi Biaya (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={kclForm.estimasiBiaya}
                  onChange={(e) => setKclForm({ ...kclForm, estimasiBiaya: e.target.value })}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <DriveUploadField
                  label="Bukti Foto / Dokumen"
                  value={kclForm.linkDokumentasi}
                  onChange={(url) => setKclForm({ ...kclForm, linkDokumentasi: url })}
                  category="KECELAKAAN"
                  isUploading={isUploadingDrive}
                  onRequestUpload={onUploadEvidence}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Kerusakan Kendaraan</label>
                <input
                  type="text"
                  value={kclForm.kerusakanKendaraan}
                  onChange={(e) => setKclForm({ ...kclForm, kerusakanKendaraan: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Kerusakan Pihak Ketiga</label>
                <input
                  type="text"
                  value={kclForm.kerusakanPihakKetiga}
                  onChange={(e) => setKclForm({ ...kclForm, kerusakanPihakKetiga: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Kronologi Kejadian</label>
                <textarea
                  rows={2}
                  value={kclForm.kronologiKejadian}
                  onChange={(e) => setKclForm({ ...kclForm, kronologiKejadian: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Laporan</span>
              </button>
            </div>
          </form>

          <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
            <div className="md:hidden divide-y divide-slate-100 px-4">
              {data.kecelakaan.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">Belum ada laporan kecelakaan.</p>
              ) : (
                [...data.kecelakaan].reverse().map((k) => (
                  <div key={k.idKecelakaan} className="py-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0B1E45]">
                        {k.noBody} · {k.jenisKecelakaan}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {k.idKecelakaan} · {k.tanggalKejadian} · {k.namaSupir}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">{k.lokasiKejadian}</p>
                      {k.linkDokumentasi && k.linkDokumentasi.startsWith('http') && (
                        <a
                          href={k.linkDokumentasi}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF2FC] text-[#003B99] text-[11px] font-bold"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Lihat Bukti</span>
                        </a>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold font-mono tabular-nums text-[#0B1E45]">
                        {formatRupiah(k.estimasiBiaya)}
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusText status={k.statusInvestigasi} />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F7FD] font-bold text-slate-600">
                    <th className="px-4 py-3.5">ID</th>
                    <th className="px-4 py-3.5">Tanggal</th>
                    <th className="px-4 py-3.5">Unit &amp; Supir</th>
                    <th className="px-4 py-3.5">Lokasi &amp; Jenis</th>
                    <th className="px-4 py-3.5 text-right">Estimasi</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.kecelakaan.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                        Belum ada laporan kecelakaan.
                      </td>
                    </tr>
                  ) : (
                    [...data.kecelakaan].reverse().map((k) => (
                      <tr key={k.idKecelakaan} className="hover:bg-[#F3F7FD]/70">
                        <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45]">{k.idKecelakaan}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">{k.tanggalKejadian}</td>
                        <td className="px-4 py-3.5">
                          <div className="font-extrabold text-[#0B1E45]">{k.noBody}</div>
                          <div className="text-slate-500">{k.namaSupir}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-[#0B1E45]">{k.lokasiKejadian}</div>
                          <div className="text-slate-500">{k.jenisKecelakaan}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold">
                          {formatRupiah(k.estimasiBiaya)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusText status={k.statusInvestigasi} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {k.linkDokumentasi && k.linkDokumentasi.startsWith('http') ? (
                            <a
                              href={k.linkDokumentasi}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EBF2FC] text-[#003B99] font-bold hover:bg-[#dce8fa]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Bukti</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. INVESTIGASI */}
      {subTab === 'investigasi' && (
        <div key="investigasi" className="space-y-5 animate-kpm-enter">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!invForm.idKecelakaan) return;
              onAddInvestigasi(invForm);
              setInvForm((p) => ({
                ...p,
                faktaKejadian: '',
                hasilInvestigasi: '',
                rekomendasi: '',
                linkDokumen: '',
              }));
            }}
            className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#0B1E45] border-b border-slate-100 pb-3">
              Hasil Investigasi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ID Kecelakaan</label>
                <select
                  value={invForm.idKecelakaan}
                  onChange={(e) => setInvForm({ ...invForm, idKecelakaan: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih Kasus --</option>
                  {data.kecelakaan.map((k) => (
                    <option key={k.idKecelakaan} value={k.idKecelakaan}>
                      {k.idKecelakaan} — {k.noBody} ({k.namaSupir})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Investigasi</label>
                <input
                  type="text"
                  value={invForm.tanggalInvestigasi}
                  onChange={(e) => setInvForm({ ...invForm, tanggalInvestigasi: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Petugas Investigasi</label>
                <input
                  type="text"
                  value={invForm.petugasInvestigasi}
                  onChange={(e) => setInvForm({ ...invForm, petugasInvestigasi: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Faktor Penyebab</label>
                <select
                  value={invForm.faktorPenyebab}
                  onChange={(e) => setInvForm({ ...invForm, faktorPenyebab: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="Human Error">Human Error</option>
                  <option value="Faktor Kendaraan">Faktor Kendaraan</option>
                  <option value="Pihak Ketiga">Pihak Ketiga</option>
                  <option value="Cuaca / Jalan">Cuaca / Jalan</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Fakta Kejadian</label>
                <input
                  type="text"
                  value={invForm.faktaKejadian}
                  onChange={(e) => setInvForm({ ...invForm, faktaKejadian: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Bukti Pendukung</label>
                <input
                  type="text"
                  value={invForm.buktiPendukung}
                  onChange={(e) => setInvForm({ ...invForm, buktiPendukung: e.target.value })}
                  placeholder="Dashcam, foto TKP, BAP"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan Supir</label>
                <input
                  type="text"
                  value={invForm.keteranganSupir}
                  onChange={(e) => setInvForm({ ...invForm, keteranganSupir: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan Saksi</label>
                <input
                  type="text"
                  value={invForm.keteranganSaksi}
                  onChange={(e) => setInvForm({ ...invForm, keteranganSaksi: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Hasil Investigasi</label>
                <input
                  type="text"
                  value={invForm.hasilInvestigasi}
                  onChange={(e) => setInvForm({ ...invForm, hasilInvestigasi: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Rekomendasi</label>
                <input
                  type="text"
                  value={invForm.rekomendasi}
                  onChange={(e) => setInvForm({ ...invForm, rekomendasi: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <DriveUploadField
                  label="Dokumen / Bukti Investigasi"
                  value={invForm.linkDokumen}
                  onChange={(url) => setInvForm({ ...invForm, linkDokumen: url })}
                  category="INVESTIGASI"
                  isUploading={isUploadingDrive}
                  onRequestUpload={onUploadEvidence}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Investigasi</span>
              </button>
            </div>
          </form>

          <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
            <div className="md:hidden divide-y divide-slate-100 px-4">
              {data.investigasi.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">Belum ada data investigasi.</p>
              ) : (
                [...data.investigasi].reverse().map((inv) => (
                  <div key={inv.idInvestigasi} className="py-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-extrabold text-[#0B1E45]">
                        {inv.idInvestigasi} · {inv.idKecelakaan}
                      </p>
                      <span className="text-xs font-bold text-[#003B99]">{inv.faktorPenyebab}</span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500">
                      {inv.tanggalInvestigasi} · {inv.petugasInvestigasi}
                    </p>
                    <p className="text-xs text-slate-700">{inv.hasilInvestigasi}</p>
                    {inv.linkDokumen && inv.linkDokumen.startsWith('http') && (
                      <a
                        href={inv.linkDokumen}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF2FC] text-[#003B99] text-[11px] font-bold"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Dokumen</span>
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F7FD] font-bold text-slate-600">
                    <th className="px-4 py-3.5">ID Inv</th>
                    <th className="px-4 py-3.5">ID Kecelakaan</th>
                    <th className="px-4 py-3.5">Tanggal</th>
                    <th className="px-4 py-3.5">Petugas</th>
                    <th className="px-4 py-3.5">Faktor Penyebab</th>
                    <th className="px-4 py-3.5">Hasil &amp; Rekomendasi</th>
                    <th className="px-4 py-3.5 text-right">Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.investigasi.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                        Belum ada data investigasi.
                      </td>
                    </tr>
                  ) : (
                    [...data.investigasi].reverse().map((inv) => (
                      <tr key={inv.idInvestigasi} className="hover:bg-[#F3F7FD]/70">
                        <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45]">{inv.idInvestigasi}</td>
                        <td className="px-4 py-3.5 font-mono">{inv.idKecelakaan}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">{inv.tanggalInvestigasi}</td>
                        <td className="px-4 py-3.5">{inv.petugasInvestigasi}</td>
                        <td className="px-4 py-3.5 font-semibold">{inv.faktorPenyebab}</td>
                        <td className="px-4 py-3.5 max-w-sm">
                          <div className="text-[#0B1E45]">{inv.hasilInvestigasi}</div>
                          <div className="text-slate-500 truncate">{inv.rekomendasi}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {inv.linkDokumen && inv.linkDokumen.startsWith('http') ? (
                            <a
                              href={inv.linkDokumen}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EBF2FC] text-[#003B99] font-bold hover:bg-[#dce8fa]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Bukti</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. TANGGUNG JAWAB */}
      {subTab === 'tanggung_jawab' && (
        <div key="tanggung_jawab" className="space-y-5 animate-kpm-enter">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tjForm.idKecelakaan) return;
              onAddTanggungJawab({
                ...tjForm,
                persentaseTanggungJawab: Number(tjForm.persentaseTanggungJawab) || 0,
                nilaiTanggungJawab: Number(tjForm.nilaiTanggungJawab) || 0,
              });
              setTjForm((p) => ({
                ...p,
                nilaiTanggungJawab: '0',
                alasanPenetapan: '',
                linkBeritaAcara: '',
              }));
            }}
            className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#0B1E45] border-b border-slate-100 pb-3">
              Penetapan Tanggung Jawab
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ID Kecelakaan</label>
                <select
                  value={tjForm.idKecelakaan}
                  onChange={(e) => setTjForm({ ...tjForm, idKecelakaan: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih Kasus --</option>
                  {data.kecelakaan.map((k) => (
                    <option key={k.idKecelakaan} value={k.idKecelakaan}>
                      {k.idKecelakaan} — {k.noBody}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ID Supir</label>
                <select
                  value={tjForm.idSupir}
                  onChange={(e) => setTjForm({ ...tjForm, idSupir: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih Supir --</option>
                  {data.supir.map((d) => (
                    <option key={d.idSupir} value={d.idSupir}>
                      {d.idSupir} — {d.namaSupir}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Keputusan</label>
                <input
                  type="text"
                  value={tjForm.tanggalKeputusan}
                  onChange={(e) => setTjForm({ ...tjForm, tanggalKeputusan: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Pihak Bertanggung Jawab</label>
                <input
                  type="text"
                  value={tjForm.pihakBertanggungJawab}
                  onChange={(e) => setTjForm({ ...tjForm, pihakBertanggungJawab: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Persentase TJ (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={tjForm.persentaseTanggungJawab}
                  onChange={(e) => setTjForm({ ...tjForm, persentaseTanggungJawab: e.target.value })}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nilai Tanggung Jawab (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={tjForm.nilaiTanggungJawab}
                  onChange={(e) => setTjForm({ ...tjForm, nilaiTanggungJawab: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Status Kesepakatan</label>
                <select
                  value={tjForm.statusKesepakatan}
                  onChange={(e) => setTjForm({ ...tjForm, statusKesepakatan: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="SEPAKAT">SEPAKAT</option>
                  <option value="NEGOSIASI">NEGOSIASI</option>
                  <option value="BELUM SEPAKAT">BELUM SEPAKAT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Hasil Penetapan</label>
                <input
                  type="text"
                  value={tjForm.hasilPenetapan}
                  onChange={(e) => setTjForm({ ...tjForm, hasilPenetapan: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Alasan Penetapan</label>
                <input
                  type="text"
                  value={tjForm.alasanPenetapan}
                  onChange={(e) => setTjForm({ ...tjForm, alasanPenetapan: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <DriveUploadField
                  label="Berita Acara"
                  value={tjForm.linkBeritaAcara}
                  onChange={(url) => setTjForm({ ...tjForm, linkBeritaAcara: url })}
                  category="BERITA_ACARA_TJ"
                  isUploading={isUploadingDrive}
                  onRequestUpload={onUploadEvidence}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Penetapan TJ</span>
              </button>
            </div>
          </form>

          <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
            <div className="md:hidden divide-y divide-slate-100 px-4">
              {data.tanggungJawab.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Belum ada penetapan tanggung jawab.
                </p>
              ) : (
                [...data.tanggungJawab].reverse().map((tj) => (
                  <div key={tj.idTanggungJawab} className="py-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-[#0B1E45]">{tj.idTanggungJawab}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {tj.idKecelakaan} · {tj.idSupir}
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        {tj.pihakBertanggungJawab} ({tj.persentaseTanggungJawab}%)
                      </p>
                      {tj.linkBeritaAcara && tj.linkBeritaAcara.startsWith('http') && (
                        <a
                          href={tj.linkBeritaAcara}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF2FC] text-[#003B99] text-[11px] font-bold"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Berita Acara</span>
                        </a>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold font-mono tabular-nums text-[#0B1E45]">
                        {formatRupiah(tj.nilaiTanggungJawab)}
                      </p>
                      <div className="mt-0.5 flex justify-end">
                        <StatusText status={tj.statusKesepakatan} />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F7FD] font-bold text-slate-600">
                    <th className="px-4 py-3.5">ID TJ</th>
                    <th className="px-4 py-3.5">Kecelakaan / Supir</th>
                    <th className="px-4 py-3.5">Pihak &amp; %</th>
                    <th className="px-4 py-3.5 text-right">Nilai Tanggungan</th>
                    <th className="px-4 py-3.5">Kesepakatan</th>
                    <th className="px-4 py-3.5 text-right">Berita Acara</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.tanggungJawab.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                        Belum ada penetapan tanggung jawab.
                      </td>
                    </tr>
                  ) : (
                    [...data.tanggungJawab].reverse().map((tj) => (
                      <tr key={tj.idTanggungJawab} className="hover:bg-[#F3F7FD]/70">
                        <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45]">{tj.idTanggungJawab}</td>
                        <td className="px-4 py-3.5 font-mono">
                          {tj.idKecelakaan} · {tj.idSupir}
                        </td>
                        <td className="px-4 py-3.5">
                          {tj.pihakBertanggungJawab} ({tj.persentaseTanggungJawab}%)
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-extrabold tabular-nums">
                          {formatRupiah(tj.nilaiTanggungJawab)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusText status={tj.statusKesepakatan} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {tj.linkBeritaAcara && tj.linkBeritaAcara.startsWith('http') ? (
                            <a
                              href={tj.linkBeritaAcara}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EBF2FC] text-[#003B99] font-bold hover:bg-[#dce8fa]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Bukti</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. PEMBAYARAN */}
      {subTab === 'pembayaran' && (
        <div key="pembayaran" className="space-y-5 animate-kpm-enter">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!byrForm.idTanggungJawab) return;
              onAddPembayaran({
                ...byrForm,
                jumlahPembayaran: Number(byrForm.jumlahPembayaran) || 0,
              });
              setByrForm((p) => ({
                ...p,
                jumlahPembayaran: '0',
                buktiPembayaran: '',
                keterangan: '',
              }));
            }}
            className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h2 className="text-base font-extrabold text-[#0B1E45]">
                Pembayaran Tanggung Jawab
              </h2>
              <div className="rounded-2xl bg-gradient-to-r from-[#082357] to-[#0B5ED7] text-white px-4 py-2.5 text-right font-mono tabular-nums text-xs">
                <div className="text-blue-100/80">
                  Total: {formatRupiah(paymentSummary.totalNilai)} · Terbayar:{' '}
                  {formatRupiah(paymentSummary.prevPaid)}
                </div>
                <div className="text-sm font-extrabold text-[#FFB088] mt-0.5">
                  Sisa: {formatRupiah(paymentSummary.sisaSetelahBayar)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ID Tanggung Jawab</label>
                <select
                  value={byrForm.idTanggungJawab}
                  onChange={(e) => setByrForm({ ...byrForm, idTanggungJawab: e.target.value })}
                  required
                  className={INPUT_CLASS}
                >
                  <option value="">-- Pilih ID TJ --</option>
                  {data.tanggungJawab.map((tj) => (
                    <option key={tj.idTanggungJawab} value={tj.idTanggungJawab}>
                      {tj.idTanggungJawab} — {tj.idKecelakaan} ({formatRupiah(tj.nilaiTanggungJawab)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Pembayaran</label>
                <input
                  type="text"
                  value={byrForm.tanggalPembayaran}
                  onChange={(e) => setByrForm({ ...byrForm, tanggalPembayaran: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Jumlah Pembayaran (Rp)</label>
                <input
                  type="number"
                  min={1}
                  value={byrForm.jumlahPembayaran}
                  onChange={(e) => setByrForm({ ...byrForm, jumlahPembayaran: e.target.value })}
                  required
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Metode Pembayaran</label>
                <select
                  value={byrForm.metodePembayaran}
                  onChange={(e) => setByrForm({ ...byrForm, metodePembayaran: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="Potong Gaji / Transfer">Potong Gaji / Transfer</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="Tunai">Tunai</option>
                  <option value="Klaim Asuransi">Klaim Asuransi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Penerima Pembayaran</label>
                <input
                  type="text"
                  value={byrForm.penerimaPembayaran}
                  onChange={(e) => setByrForm({ ...byrForm, penerimaPembayaran: e.target.value })}
                  required
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-2">
                <DriveUploadField
                  label="Bukti Pembayaran"
                  value={byrForm.buktiPembayaran}
                  onChange={(url) => setByrForm({ ...byrForm, buktiPembayaran: url })}
                  category="BUKTI_BAYAR"
                  placeholder="Upload struk/bukti atau isi no referensi..."
                  isUploading={isUploadingDrive}
                  onRequestUpload={onUploadEvidence}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Keterangan</label>
                <input
                  type="text"
                  value={byrForm.keterangan}
                  onChange={(e) => setByrForm({ ...byrForm, keterangan: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Pembayaran</span>
              </button>
            </div>
          </form>

          <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
            <div className="md:hidden divide-y divide-slate-100 px-4">
              {data.pembayaran.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Belum ada catatan pembayaran.
                </p>
              ) : (
                [...data.pembayaran].reverse().map((p) => (
                  <div key={p.idPembayaran} className="py-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold text-[#0B1E45]">
                        {p.idPembayaran} · {p.idTanggungJawab}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {p.tanggalPembayaran} · {p.metodePembayaran}
                      </p>
                      {p.buktiPembayaran && p.buktiPembayaran.startsWith('http') && (
                        <a
                          href={p.buktiPembayaran}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF2FC] text-[#003B99] text-[11px] font-bold"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Bukti Bayar</span>
                        </a>
                      )}
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-sm font-extrabold text-emerald-700">
                        {formatRupiah(p.jumlahPembayaran)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Sisa: {formatRupiah(p.sisaTanggungan)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3F7FD] font-bold text-slate-600">
                    <th className="px-4 py-3.5">ID Bayar</th>
                    <th className="px-4 py-3.5">ID TJ</th>
                    <th className="px-4 py-3.5">Tanggal</th>
                    <th className="px-4 py-3.5">Metode</th>
                    <th className="px-4 py-3.5 text-right">Jumlah Bayar</th>
                    <th className="px-4 py-3.5 text-right">Sisa Tanggungan</th>
                    <th className="px-4 py-3.5 text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pembayaran.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                        Belum ada catatan pembayaran.
                      </td>
                    </tr>
                  ) : (
                    [...data.pembayaran].reverse().map((p) => (
                      <tr key={p.idPembayaran} className="hover:bg-[#F3F7FD]/70">
                        <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45]">{p.idPembayaran}</td>
                        <td className="px-4 py-3.5 font-mono">{p.idTanggungJawab}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">{p.tanggalPembayaran}</td>
                        <td className="px-4 py-3.5">{p.metodePembayaran}</td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-emerald-700">
                          {formatRupiah(p.jumlahPembayaran)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-extrabold tabular-nums text-[#0B1E45]">
                          {formatRupiah(p.sisaTanggungan)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {p.buktiPembayaran && p.buktiPembayaran.startsWith('http') ? (
                            <a
                              href={p.buktiPembayaran}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EBF2FC] text-[#003B99] font-bold hover:bg-[#dce8fa]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Bukti</span>
                            </a>
                          ) : (
                            <span className="text-slate-400">{p.buktiPembayaran || '—'}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
