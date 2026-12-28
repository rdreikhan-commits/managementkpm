import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import {
  Wrench,
  ClipboardCheck,
  UserCheck,
  LayoutGrid,
  Database,
  Plus,
  ChevronRight,
  Wifi,
  TrendingUp,
  Truck,
  Users,
  AlertTriangle,
  History,
  MoreHorizontal,
  Award,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { ROLE_PRESETS } from '../constants/schema';
import type { PortalData, PortalTabId, RoleName, UserAccessRecord } from '../types/portal';
import { formatRupiah } from '../services/sheetsApi';
import { getSimExpiryDays } from '../utils/driverUtils';
import { StatusText } from './StatusText';

interface DashboardViewProps {
  data: PortalData;
  userName?: string;
  roleKey?: RoleName;
  canSeeFinance?: boolean;
  isScopedToPersonal?: boolean;
  canFilterByAccount?: boolean;
  accounts?: UserAccessRecord[];
  selectedAccountFilter?: string;
  onChangeAccountFilter?: (email: string) => void;
  accountContributions?: Record<string, number>;
  onNavigate: (tab: PortalTabId) => void;
  onInitializeDatabase: (includeSeed: boolean) => void;
  onOpenAllMenus?: () => void;
}

type PeriodFilter = 'hari' | 'minggu' | 'bulan' | 'semua';

function parseIndoDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const clean = dateStr.trim().split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const d = new Date(`${clean}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parts = clean.split(/[/-]/);
  if (parts.length === 3) {
    const [d, m, y] = parts.map((p) => Number(p));
    if (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const parsed = new Date(y, m - 1, d);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function isWithinPeriod(dateStr: string, period: PeriodFilter): boolean {
  if (period === 'semua') return true;
  const parsed = parseIndoDate(dateStr);
  if (!parsed) return true;
  const now = new Date();
  const diffDays = (now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
  if (period === 'hari') return diffDays <= 1.5;
  if (period === 'minggu') return diffDays <= 7.5;
  return diffDays <= 31;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  userName = 'Operator KPM',
  roleKey = 'SUPER_ADMIN',
  canSeeFinance = true,
  isScopedToPersonal = false,
  canFilterByAccount = false,
  accounts = [],
  selectedAccountFilter = 'ALL',
  onChangeAccountFilter,
  accountContributions = {},
  onNavigate,
  onInitializeDatabase,
  onOpenAllMenus,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('semua');

  const filteredRepairs = useMemo(
    () => data.perbaikan.filter((r) => isWithinPeriod(r.tanggalMasuk, period)),
    [data.perbaikan, period]
  );

  const expiringDrivers = useMemo(
    () =>
      data.supir
        .map((d) => ({ driver: d, days: getSimExpiryDays(d.masaBerlakuSim) }))
        .filter((x) => x.days !== null && x.days <= 60)
        .sort((a, b) => (a.days ?? 999) - (b.days ?? 999)),
    [data.supir]
  );

  const stats = useMemo(() => {
    const totalKendaraan = data.kendaraan.length;
    const kendaraanAktif = data.kendaraan.filter((v) => v.statusKendaraan === 'AKTIF').length;
    const kendaraanPerbaikan = data.kendaraan.filter((v) => v.statusKendaraan === 'PERBAIKAN').length;
    const totalSupir = data.supir.length;
    const supirAktif = data.supir.filter((d) => d.statusSupir === 'AKTIF').length;
    const totalPerbaikan = filteredRepairs.length;
    const perbaikanProses = filteredRepairs.filter((r) => r.status === 'PROSES').length;
    const totalBiayaPerbaikan = filteredRepairs.reduce((s, r) => s + r.totalBiaya, 0);
    const totalKecelakaan = data.kecelakaan.length;
    const totalInspeksiMobil = data.inspeksiMobil.length;
    const totalInspeksiPengemudi = data.inspeksiPengemudi.length;
    const totalEvaluasiPengemudi = data.evaluasiPengemudi.length;
    const readinessPct =
      totalKendaraan > 0 ? Math.round((kendaraanAktif / totalKendaraan) * 100) : 0;
    const driverReadinessPct =
      totalSupir > 0 ? Math.round((supirAktif / totalSupir) * 100) : 0;
    const avgEval =
      data.evaluasiPengemudi.length > 0
        ? Math.round(
            data.evaluasiPengemudi.reduce((s, e) => s + e.persentase, 0) /
              data.evaluasiPengemudi.length
          )
        : 0;

    return {
      totalKendaraan,
      kendaraanAktif,
      kendaraanPerbaikan,
      totalSupir,
      supirAktif,
      totalPerbaikan,
      perbaikanProses,
      totalBiayaPerbaikan,
      totalKecelakaan,
      totalInspeksiMobil,
      totalInspeksiPengemudi,
      totalEvaluasiPengemudi,
      readinessPct,
      driverReadinessPct,
      avgEval,
    };
  }, [data, filteredRepairs]);

  const stackedCostByUnit = useMemo(() => {
    const map = new Map<string, { unit: string; sparepart: number; jasa: number; total: number }>();
    filteredRepairs.forEach((r) => {
      const key = r.noBody || 'Lain';
      const prev = map.get(key) || { unit: key, sparepart: 0, jasa: 0, total: 0 };
      prev.sparepart += r.biayaSparepart;
      prev.jasa += r.biayaJasa;
      prev.total += r.totalBiaya;
      map.set(key, prev);
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);
  }, [filteredRepairs]);

  const radarData = useMemo(() => {
    const supirPct = stats.totalSupir > 0 ? Math.round((stats.supirAktif / stats.totalSupir) * 100) : 0;
    const perbaikanSelesaiPct =
      stats.totalPerbaikan > 0
        ? Math.round(
            ((stats.totalPerbaikan - stats.perbaikanProses) / stats.totalPerbaikan) * 100
          )
        : 0;
    const inspeksiMobilLaik =
      data.inspeksiMobil.length > 0
        ? Math.round(
            (data.inspeksiMobil.filter((i) => i.hasilAkhir === 'LAIK OPERASIONAL').length /
              data.inspeksiMobil.length) *
              100
          )
        : 0;
    const inspeksiSupirSiap =
      data.inspeksiPengemudi.length > 0
        ? Math.round(
            (data.inspeksiPengemudi.filter((i) => i.statusKelaikan === 'SIAP OPERASIONAL').length /
              data.inspeksiPengemudi.length) *
              100
          )
        : 0;

    return [
      { subject: 'Armada', score: stats.readinessPct },
      { subject: 'Supir', score: supirPct },
      { subject: 'Bengkel', score: perbaikanSelesaiPct },
      { subject: 'Cek Mobil', score: inspeksiMobilLaik },
      { subject: 'Evaluasi', score: Math.max(stats.avgEval, inspeksiSupirSiap) },
    ];
  }, [stats, data.inspeksiMobil, data.inspeksiPengemudi]);

  const quickFleet = useMemo(() => {
    const sorted = [...data.kendaraan].sort((a, b) => {
      if (a.statusKendaraan === 'PERBAIKAN' && b.statusKendaraan !== 'PERBAIKAN') return -1;
      if (b.statusKendaraan === 'PERBAIKAN' && a.statusKendaraan !== 'PERBAIKAN') return 1;
      return a.noBody.localeCompare(b.noBody);
    });
    return sorted.slice(0, 12);
  }, [data.kendaraan]);

  const recentFeed = useMemo(() => {
    if (filteredRepairs.length > 0) {
      return [...filteredRepairs]
        .reverse()
        .slice(0, 5)
        .map((r) => ({
          id: r.idPerbaikan,
          title: `${r.noBody} · ${r.jenisPerbaikan || 'Perbaikan'}`,
          subtitle: `${r.tanggalMasuk} · ${r.namaBengkel || 'Bengkel'}`,
          amount: canSeeFinance ? formatRupiah(r.totalBiaya) : r.status,
          status: r.status,
          type: 'repair' as const,
        }));
    }
    return [...data.userLog]
      .reverse()
      .slice(0, 5)
      .map((l) => ({
        id: l.idLog,
        title: `${l.aktivitas} · ${l.idData}`,
        subtitle: `${l.tanggalAktivitas} · ${l.namaUser}`,
        amount: l.modul,
        status: 'AKTIF',
        type: 'log' as const,
      }));
  }, [filteredRepairs, data.userLog, canSeeFinance]);

  const activeFilteredAccount =
    selectedAccountFilter && selectedAccountFilter !== 'ALL'
      ? accounts.find((a) => a.email.toLowerCase() === selectedAccountFilter.toLowerCase()) || null
      : null;

  const personalTotalRecords =
    data.perbaikan.length +
    data.inspeksiMobil.length +
    data.inspeksiPengemudi.length +
    data.evaluasiPengemudi.length +
    data.kecelakaan.length;

  const scopeBanner = canFilterByAccount && onChangeAccountFilter ? (
    <section
      aria-label="Filter Cakupan Akun Dasbor"
      className="rounded-[24px] bg-white px-4 sm:px-5 py-3.5 shadow-sm border border-[#0B5ED7]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-[#0B1E45]">
          {activeFilteredAccount
            ? `Filter Akun: ${activeFilteredAccount.nama}`
            : 'Dasbor Pusat · Gabungan Semua Akun'}
        </p>
        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
          {activeFilteredAccount
            ? `${activeFilteredAccount.email} · ${ROLE_PRESETS[activeFilteredAccount.role]?.label || activeFilteredAccount.role}`
            : `${accounts.length} akun terdaftar · Semua laporan staf otomatis masuk ke sini`}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative flex-1 sm:flex-initial">
          <Filter className="pointer-events-none h-3.5 w-3.5 text-[#0B5ED7] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <select
            aria-label="Filter data dasbor berdasarkan akun"
            value={selectedAccountFilter}
            onChange={(e) => onChangeAccountFilter(e.target.value)}
            className="w-full sm:w-auto min-h-[42px] rounded-full bg-[#F3F7FD] border border-[#DCE6F5] focus:border-[#0B5ED7] pl-9 pr-4 py-2 text-xs font-bold text-[#0B1E45] focus:outline-none"
          >
            <option value="ALL">Semua Akun ({accounts.length})</option>
            {accounts.map((acc) => {
              const count = accountContributions[acc.email.toLowerCase()] ?? 0;
              return (
                <option key={acc.email} value={acc.email}>
                  {acc.nama} · {ROLE_PRESETS[acc.role]?.label || acc.role} ({count})
                </option>
              );
            })}
          </select>
        </div>
        {selectedAccountFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => onChangeAccountFilter('ALL')}
            className="min-h-[42px] px-3.5 rounded-full bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            Semua
          </button>
        )}
      </div>
    </section>
  ) : isScopedToPersonal ? (
    <section
      aria-label="Informasi Cakupan Data Akun"
      className="rounded-[22px] bg-white px-4 sm:px-5 py-3 shadow-xs border border-[#0B5ED7]/12 flex flex-wrap items-center justify-between gap-2"
    >
      <p className="text-xs font-semibold text-[#0B1E45]">
        Ruang Kerja Akun Anda{' '}
        <span className="text-slate-400 font-normal">·</span>{' '}
        <span className="text-slate-600 font-normal">
          Laporan Anda otomatis menyatu ke Dasbor Pusat Manajemen
        </span>
      </p>
      <span className="text-xs font-mono tabular-nums font-bold text-[#0B5ED7] shrink-0">
        {personalTotalRecords} laporan tercatat
      </span>
    </section>
  ) : null;

  // --- ROLE VIEW 1: SUPIR (Focused, mobile-first, no costs, no admin panels) ---
  if (roleKey === 'SUPIR') {
    const recentInspections = [...data.inspeksiMobil].reverse().slice(0, 4);
    const recentDriverChecks = [...data.inspeksiPengemudi].reverse().slice(0, 4);

    return (
      <div className="space-y-5">
        {scopeBanner}
        <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-6 shadow-xl shadow-[#003B99]/20 animate-kpm-enter">
          <p className="text-xs font-bold text-blue-100/80 uppercase tracking-wider">
            Portal Pengemudi KPM Trans
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
            Halo, {userName}
          </h2>
          <p className="mt-2 text-xs text-blue-100 max-w-md leading-relaxed">
            Pastikan inspeksi kendaraan dan kesiapan diri sudah diisi sebelum berangkat. Laporkan
            keluhan teknis atau insiden segera.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-xs">
              <p className="text-xl font-extrabold font-mono tabular-nums">{stats.kendaraanAktif}</p>
              <p className="text-[11px] text-blue-100">Unit Siap</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-xs">
              <p className="text-xl font-extrabold font-mono tabular-nums">{stats.totalInspeksiMobil}</p>
              <p className="text-[11px] text-blue-100">Cek Mobil</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-xs">
              <p className="text-xl font-extrabold font-mono tabular-nums">{stats.totalInspeksiPengemudi}</p>
              <p className="text-[11px] text-blue-100">Cek Diri</p>
            </div>
          </div>
        </section>

        {/* 4 Aksi Utama Supir */}
        <section aria-label="Menu Utama Supir" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('inspeksi_mobil')}
            className="rounded-[24px] bg-white p-5 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <span className="h-12 w-12 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center mb-3">
              <ClipboardCheck className="h-6 w-6" />
            </span>
            <p className="text-sm font-extrabold text-[#0B1E45]">Cek Mobil</p>
            <p className="text-[11px] text-slate-500 mt-0.5">9 aspek sebelum jalan</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('inspeksi_pengemudi')}
            className="rounded-[24px] bg-white p-5 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <span className="h-12 w-12 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center mb-3">
              <UserCheck className="h-6 w-6" />
            </span>
            <p className="text-sm font-extrabold text-[#0B1E45]">Cek Kesiapan</p>
            <p className="text-[11px] text-slate-500 mt-0.5">18 parameter kondisi</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('perbaikan')}
            className="rounded-[24px] bg-white p-5 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <span className="h-12 w-12 rounded-full bg-orange-50 text-[#F96B27] flex items-center justify-center mb-3">
              <Wrench className="h-6 w-6" />
            </span>
            <p className="text-sm font-extrabold text-[#0B1E45]">Lapor Servis</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Keluhan / kerusakan unit</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('kecelakaan')}
            className="rounded-[24px] bg-white p-5 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
          >
            <span className="h-12 w-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-3">
              <AlertTriangle className="h-6 w-6" />
            </span>
            <p className="text-sm font-extrabold text-[#0B1E45]">Lapor Insiden</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Laporan kecelakaan</p>
          </button>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="rounded-[26px] bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B1E45]">Cek Mobil Terbaru</h3>
              <button
                type="button"
                onClick={() => onNavigate('inspeksi_mobil')}
                className="text-xs font-bold text-[#0B5ED7] hover:text-[#003B99]"
              >
                Isi Baru
              </button>
            </div>
            {recentInspections.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada cek mobil.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentInspections.map((ins) => (
                  <div key={ins.idInspeksi} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#0B1E45]">{ins.noBody} · {ins.mingguKe}</p>
                      <p className="text-[11px] text-slate-500">{ins.tanggal} · {ins.petugas}</p>
                    </div>
                    <StatusText status={ins.hasilAkhir} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[26px] bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0B1E45]">Cek Kesiapan Terbaru</h3>
              <button
                type="button"
                onClick={() => onNavigate('inspeksi_pengemudi')}
                className="text-xs font-bold text-[#0B5ED7] hover:text-[#003B99]"
              >
                Isi Baru
              </button>
            </div>
            {recentDriverChecks.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada cek kesiapan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentDriverChecks.map((chk) => (
                  <div key={chk.idInspeksi} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#0B1E45]">{chk.namaSupir}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {chk.tanggal} · Skor {chk.totalSkor}/18
                      </p>
                    </div>
                    <StatusText status={chk.statusKelaikan} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-[24px] bg-[#EBF2FC] border border-[#0B5ED7]/15 p-4 flex items-center gap-3 text-xs text-[#0B1E45]">
          <ShieldCheck className="h-5 w-5 text-[#0B5ED7] shrink-0" />
          <p className="leading-relaxed">
            <strong>Pengingat Keselamatan:</strong> Gunakan sabuk keselamatan, patuhi batas kecepatan,
            dan jangan mengemudi saat lelah atau mengantuk.
          </p>
        </section>
      </div>
    );
  }

  // --- ROLE VIEW 2: KEPALA_SUPIR (Driver management, SIM alerts, evaluations) ---
  if (roleKey === 'KEPALA_SUPIR') {
    const recentEvals = [...data.evaluasiPengemudi].reverse().slice(0, 5);
    return (
      <div className="space-y-5">
        {scopeBanner}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-5">
            <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-6 shadow-xl shadow-[#003B99]/20">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-blue-100/80">Dashboard Kepala Supir</p>
                  <p className="mt-2 text-4xl font-extrabold font-mono tabular-nums">
                    {stats.supirAktif}/{stats.totalSupir}
                  </p>
                  <p className="text-xs text-blue-100 mt-1">
                    Pengemudi Aktif · {stats.driverReadinessPct}% Kesiapan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('master_supir')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-bold shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Kelola Supir</span>
                </button>
              </div>
              <div className="mt-5 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                <span className="font-semibold text-white/90">{userName}</span>
                <span className="font-mono text-[#FFD2B8] font-bold">
                  Rata-rata Evaluasi: {stats.avgEval}%
                </span>
              </div>
            </section>

            {/* 4 Aksi Cepat Kepala Supir */}
            <section className="grid grid-cols-4 gap-2 sm:gap-3 px-1">
              <button
                type="button"
                onClick={() => onNavigate('master_supir')}
                className="group flex flex-col items-center gap-2"
              >
                <span className="h-14 w-14 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all">
                  <Users className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#0B1E45]">Supir</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('inspeksi_pengemudi')}
                className="group flex flex-col items-center gap-2"
              >
                <span className="h-14 w-14 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all">
                  <UserCheck className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#0B1E45]">Cek Supir</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('evaluasi_pengemudi')}
                className="group flex flex-col items-center gap-2"
              >
                <span className="h-14 w-14 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all">
                  <Award className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#0B1E45]">Evaluasi</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('inspeksi_mobil')}
                className="group flex flex-col items-center gap-2"
              >
                <span className="h-14 w-14 rounded-full bg-[#F96B27] group-hover:bg-[#E25818] text-white shadow-md flex items-center justify-center transition-all">
                  <ClipboardCheck className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#0B1E45]">Cek Mobil</span>
              </button>
            </section>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xl font-extrabold font-mono text-[#0B1E45]">{stats.supirAktif}</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Supir Aktif</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xl font-extrabold font-mono text-[#F96B27]">{expiringDrivers.length}</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-0.5">SIM ≤60 Hari</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xl font-extrabold font-mono text-[#0B5ED7]">{stats.totalInspeksiPengemudi}</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Cek Kesiapan</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xl font-extrabold font-mono text-[#0B1E45]">{stats.totalEvaluasiPengemudi}</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Total Evaluasi</p>
              </div>
            </div>

            <section className="rounded-[26px] bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0B1E45]">
                  Peringatan Masa Berlaku SIM (≤60 Hari)
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('master_supir')}
                  className="text-xs font-bold text-[#0B5ED7] hover:text-[#003B99]"
                >
                  Lihat Master Supir
                </button>
              </div>
              {expiringDrivers.length === 0 ? (
                <p className="text-xs text-emerald-700 bg-emerald-50 rounded-2xl p-4 font-semibold">
                  Semua SIM pengemudi masih berlaku lebih dari 60 hari.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {expiringDrivers.slice(0, 6).map(({ driver, days }) => (
                    <div key={driver.idSupir} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-[#0B1E45]">{driver.namaSupir}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {driver.jenisSim} · Exp {driver.masaBerlakuSim}
                        </p>
                      </div>
                      <span
                        className={`font-bold font-mono ${
                          (days ?? 0) < 0 ? 'text-red-600' : 'text-[#F96B27]'
                        }`}
                      >
                        {(days ?? 0) < 0 ? 'Kadaluarsa' : `${days} hari lagi`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[26px] bg-white p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold text-[#0B1E45]">Evaluasi Pengemudi Terbaru</h3>
              {recentEvals.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">Belum ada data evaluasi pengemudi.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentEvals.map((ev) => (
                    <div key={ev.idEvaluasi} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-[#0B1E45]">{ev.namaSupir}</p>
                        <p className="text-[11px] text-slate-500">{ev.tanggal} · {ev.evaluator}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-extrabold text-[#0B5ED7]">{ev.persentase}%</p>
                        <StatusText status={ev.kategori} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  // --- ROLE VIEW 3: Standard Executive / Operations Dashboard ---
  const periodOptions: { id: PeriodFilter; label: string }[] = [
    { id: 'hari', label: 'Hari Ini' },
    { id: 'minggu', label: 'Mingguan' },
    { id: 'bulan', label: 'Bulanan' },
    { id: 'semua', label: 'Semua' },
  ];

  const totalDots = 16;
  const filledDots = Math.round((stats.readinessPct / 100) * totalDots);

  return (
    <div className="space-y-5">
      {scopeBanner}
      {/* Compact First-Time Setup Banner (Admin/Manager only) */}
      {(roleKey === 'SUPER_ADMIN' || roleKey === 'MANAGER_OPS') &&
        (data.missingSheets.length > 0 || (data.kendaraan.length === 0 && data.supir.length === 0)) && (
          <div className="rounded-[26px] bg-white p-5 shadow-sm border border-[#0B5ED7]/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-kpm-enter">
            <div>
              <h2 className="text-sm font-extrabold text-[#0B1E45]">
                {data.missingSheets.length > 0
                  ? `${data.missingSheets.length} Tab Database Belum Siap`
                  : 'Database Siap — Mulai Input atau Sinkron Google Sheets'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {data.missingSheets.length > 0
                  ? 'Klik tombol di samping untuk menyiapkan struktur 13 tab di Google Sheets (tanpa data contoh).'
                  : 'Data awal sudah dibersihkan. Anda bisa input armada/supir manual atau hubungkan Google Sheets agar tersinkron otomatis.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {data.missingSheets.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onInitializeDatabase(false)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95 whitespace-nowrap"
                >
                  <Database className="h-4 w-4" />
                  <span>Setup 13 Tab Kosong</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('backup_sync')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95 whitespace-nowrap"
                  >
                    <Database className="h-4 w-4" />
                    <span>Sinkron Sheets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('master_armada')}
                    className="min-h-[44px] px-4 py-2.5 text-xs font-bold text-[#003B99] bg-[#EBF2FC] hover:bg-[#dce8fa] rounded-full transition-all active:scale-95 whitespace-nowrap"
                  >
                    Input Armada
                  </button>
                </>
              )}
            </div>
          </div>
        )}

      {/* Main Responsive Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-5 space-y-5">
          {/* Signature KPM Royal Blue Hero Card */}
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 sm:p-6 shadow-xl shadow-[#003B99]/20 animate-kpm-enter">
            <div
              className="pointer-events-none absolute -top-12 right-12 h-44 w-44 rounded-full bg-[#3898FF]/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex items-stretch justify-between gap-3">
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold tracking-wide text-white">KPM TRANS</p>
                    <p className="text-[11px] text-blue-100/80 mt-0.5">
                      {canSeeFinance ? 'Total Biaya Perbaikan' : 'Unit Siap Operasional'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('perbaikan')}
                    className="inline-flex items-center gap-1.5 min-h-[36px] pl-1.5 pr-3.5 py-1 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-bold shadow-md shadow-[#F96B27]/30 transition-all active:scale-95 whitespace-nowrap shrink-0"
                  >
                    <span className="h-6 w-6 rounded-full bg-white text-[#F96B27] flex items-center justify-center">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                    <span>Input Servis</span>
                  </button>
                </div>

                <div className="mt-5">
                  <p className="text-3xl sm:text-[34px] font-extrabold tracking-tight font-mono tabular-nums text-white leading-tight truncate">
                    {canSeeFinance
                      ? formatRupiah(stats.totalBiayaPerbaikan)
                      : `${stats.kendaraanAktif}/${stats.totalKendaraan} Unit`}
                  </p>
                  <p className="mt-2 text-xs font-mono text-blue-100/80 tabular-nums">
                    {stats.totalPerbaikan} transaksi · {stats.perbaikanProses} proses
                  </p>
                </div>

                <div className="mt-6 pt-3 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white/90 truncate">{userName}</span>
                  <span className="font-mono text-[#FFD2B8] font-bold tabular-nums shrink-0">
                    {stats.kendaraanAktif}/{stats.totalKendaraan} Unit Aktif
                  </span>
                </div>
              </div>

              {/* Right Vertical KPM Orange Tab */}
              <button
                type="button"
                onClick={() => onNavigate('master_armada')}
                title="Kesiapan Armada"
                className="w-11 shrink-0 rounded-2xl bg-[#F96B27] hover:bg-[#E25818] text-white flex flex-col items-center justify-center gap-2 py-3 shadow-md transition-all active:scale-95"
              >
                <Wifi className="h-4 w-4 rotate-90" />
                <span className="text-[11px] font-extrabold font-mono tabular-nums">
                  {stats.readinessPct}%
                </span>
              </button>
            </div>
          </section>

          {/* 4 Circular Quick Action Buttons */}
          <section aria-label="Aksi Cepat" className="grid grid-cols-4 gap-2 sm:gap-3 px-1 animate-kpm-delay-1">
            <button
              type="button"
              onClick={() => onNavigate('perbaikan')}
              className="group flex flex-col items-center gap-2 focus:outline-none"
            >
              <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-95">
                <Wrench className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="text-xs font-bold text-[#0B1E45] whitespace-nowrap">Perbaikan</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inspeksi_mobil')}
              className="group flex flex-col items-center gap-2 focus:outline-none"
            >
              <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-95">
                <ClipboardCheck className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="text-xs font-bold text-[#0B1E45] whitespace-nowrap">Cek Mobil</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inspeksi_pengemudi')}
              className="group flex flex-col items-center gap-2 focus:outline-none"
            >
              <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-white group-hover:bg-[#0B5ED7] text-[#0B5ED7] group-hover:text-white shadow-sm flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-95">
                <UserCheck className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="text-xs font-bold text-[#0B1E45] whitespace-nowrap">Cek Supir</span>
            </button>

            <button
              type="button"
              onClick={() => (onOpenAllMenus ? onOpenAllMenus() : onNavigate('master_armada'))}
              className="group flex flex-col items-center gap-2 focus:outline-none"
            >
              <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-[#F96B27] group-hover:bg-[#E25818] text-white shadow-md shadow-[#F96B27]/25 flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-95">
                <LayoutGrid className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="text-xs font-bold text-[#0B1E45] whitespace-nowrap">Semua Menu</span>
            </button>
          </section>

          {/* Armada Cepat Strip */}
          <section className="rounded-[26px] bg-white p-4 sm:p-5 shadow-sm animate-kpm-delay-2">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-extrabold text-[#0B1E45]">Armada Cepat</h2>
              <button
                type="button"
                onClick={() => onNavigate('master_armada')}
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B5ED7] hover:text-[#003B99] min-h-[32px]"
              >
                <span>Lihat semua</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {quickFleet.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Belum ada unit terdaftar.</p>
            ) : (
              <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar pb-1">
                {quickFleet.map((v) => {
                  const isRepair = v.statusKendaraan === 'PERBAIKAN';
                  return (
                    <button
                      key={v.idKendaraan}
                      type="button"
                      onClick={() => onNavigate(isRepair ? 'perbaikan' : 'master_armada')}
                      className="flex flex-col items-center gap-1.5 shrink-0 group focus:outline-none"
                    >
                      <span
                        className={`h-12 w-12 rounded-full flex items-center justify-center text-[11px] font-extrabold font-mono transition-transform group-hover:scale-105 group-active:scale-95 border-2 ${
                          isRepair
                            ? 'bg-orange-50 text-[#F96B27] border-[#F96B27]'
                            : 'bg-[#0B5ED7] text-white border-[#8DB9FF]'
                        }`}
                      >
                        {v.noBody.replace('KPM', '') || v.noBody.slice(0, 3)}
                      </span>
                      <span className="text-[11px] font-bold text-[#0B1E45] whitespace-nowrap">
                        {v.noBody}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Activity Sheet */}
          <section className="rounded-[28px] bg-white p-5 shadow-sm animate-kpm-delay-3">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#EBF2FC]" aria-hidden="true" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold text-[#0B1E45]">Aktivitas Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate(filteredRepairs.length > 0 ? 'perbaikan' : 'log_aktivitas')}
                className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0B5ED7] hover:text-[#003B99] min-h-[32px]"
              >
                <span>Lihat semua</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentFeed.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs font-semibold text-slate-600">Belum ada aktivitas tercatat.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('perbaikan')}
                  className="mt-3 min-h-[42px] px-5 py-2 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
                >
                  Input Perbaikan
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentFeed.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-11 w-11 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
                        {item.type === 'repair' ? (
                          <Wrench className="h-4 w-4" />
                        ) : (
                          <History className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#0B1E45] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {canSeeFinance && (
                        <p className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-[#0B1E45]">
                          {item.amount}
                        </p>
                      )}
                      {item.type === 'repair' && (
                        <div className="mt-0.5 flex justify-end">
                          <StatusText status={item.status} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-7 space-y-5">
          {/* Circular Period Filter Row */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-0.5 animate-kpm-enter">
            {periodOptions.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`flex-1 min-w-[76px] h-[60px] sm:h-[64px] rounded-full text-xs font-bold transition-all active:scale-95 whitespace-nowrap px-3 ${
                    active
                      ? 'bg-[#0B5ED7] text-white shadow-md shadow-[#0B5ED7]/25'
                      : 'bg-white text-slate-700 hover:text-[#0B5ED7] shadow-xs'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* 2-Column Bento: Royal Blue Readiness Card + Deep Navy Radar Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-kpm-delay-1">
            <div className="rounded-[26px] bg-gradient-to-br from-[#0B5ED7] to-[#2684FF] text-white p-5 flex flex-col justify-between min-h-[210px] shadow-md shadow-[#0B5ED7]/20">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-50">
                    <TrendingUp className="h-4 w-4" />
                    <span>Kesiapan Armada</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('master_armada')}
                    aria-label="Detail armada"
                    className="h-8 w-8 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 transition-colors"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 text-4xl font-extrabold font-mono tabular-nums tracking-tight">
                  {stats.readinessPct}%
                </p>
                <p className="mt-1.5 text-xs font-medium text-blue-100 leading-relaxed">
                  {stats.kendaraanAktif} unit aktif · {stats.kendaraanPerbaikan} unit perbaikan
                </p>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                  <span>Target Operasional</span>
                  <span className="font-mono tabular-nums">
                    {stats.kendaraanAktif}/{stats.totalKendaraan} Unit
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 bg-[#082357]/30 rounded-full px-2 py-1.5">
                  {Array.from({ length: totalDots }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 flex-1 rounded-full transition-colors ${
                        idx < filledDots ? 'bg-[#F96B27]' : 'bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-[26px] bg-[#082357] text-white p-4 flex flex-col justify-between min-h-[210px] shadow-md">
              <div className="flex items-center justify-between px-1">
                <p className="text-xs font-bold text-white">Kesehatan Operasional</p>
                <span className="text-[11px] font-mono text-[#F96B27] font-bold">%</span>
              </div>
              <div className="h-[155px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="52%" outerRadius="68%" data={radarData}>
                    <PolarGrid stroke="#21407A" />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{ fill: '#CBE0FF', fontSize: 10, fontWeight: 600 }}
                    />
                    <Radar
                      name="Skor"
                      dataKey="score"
                      stroke="#F96B27"
                      strokeWidth={2}
                      fill="#F96B27"
                      fillOpacity={0.32}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-between px-1 text-[11px] text-blue-200/80 font-mono tabular-nums">
                <span>{stats.totalInspeksiMobil} Cek Mobil</span>
                <span>{stats.totalEvaluasiPengemudi} Evaluasi</span>
              </div>
            </div>
          </div>

          {/* Overview Stacked Bar Chart White Sheet (only if canSeeFinance) */}
          {canSeeFinance && (
            <section className="rounded-[28px] bg-white p-5 sm:p-6 shadow-sm animate-kpm-delay-2">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Biaya Perbaikan per Unit</p>
                  <p className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[#0B1E45]">
                    {formatRupiah(stats.totalBiayaPerbaikan)}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0B5ED7]" />
                    <span>Sparepart</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F96B27]" />
                    <span>Jasa</span>
                  </span>
                </div>
              </div>

              {stackedCostByUnit.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-center rounded-2xl bg-[#F3F7FD] p-6">
                  <p className="text-sm font-bold text-[#0B1E45]">Belum ada data biaya</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('perbaikan')}
                    className="mt-4 min-h-[44px] px-5 py-2.5 text-xs font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-95"
                  >
                    Input Perbaikan
                  </button>
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stackedCostByUnit}
                      margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4ECF8" vertical={false} />
                      <XAxis
                        dataKey="unit"
                        tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) =>
                          v >= 1000000 ? `${(v / 1000000).toFixed(1)}jt` : `${Math.round(v / 1000)}rb`
                        }
                      />
                      <Tooltip
                        formatter={(val, name) => [
                          formatRupiah(Number(val || 0)),
                          name === 'sparepart' ? 'Sparepart' : 'Jasa',
                        ]}
                        contentStyle={{
                          backgroundColor: '#082357',
                          borderRadius: '14px',
                          border: 'none',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#FFFFFF' }}
                        labelStyle={{ color: '#F96B27', fontWeight: 700, marginBottom: '4px' }}
                      />
                      <Bar
                        dataKey="sparepart"
                        stackId="cost"
                        fill="#0B5ED7"
                        radius={[4, 4, 4, 4]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="jasa"
                        stackId="cost"
                        fill="#F96B27"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          )}

          {/* Compact 4-Metric Operational Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-kpm-delay-3">
            <button
              type="button"
              onClick={() => onNavigate('master_armada')}
              className="rounded-3xl bg-white p-4 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
            >
              <span className="h-9 w-9 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center mb-3">
                <Truck className="h-4 w-4" />
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#0B1E45]">
                {stats.totalKendaraan}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Total Armada</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('master_supir')}
              className="rounded-3xl bg-white p-4 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
            >
              <span className="h-9 w-9 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center mb-3">
                <Users className="h-4 w-4" />
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#0B1E45]">
                {stats.totalSupir}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Total Supir</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inspeksi_mobil')}
              className="rounded-3xl bg-white p-4 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
            >
              <span className="h-9 w-9 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center mb-3">
                <ClipboardCheck className="h-4 w-4" />
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#0B1E45]">
                {stats.totalInspeksiMobil + stats.totalInspeksiPengemudi}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Total Inspeksi</p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kecelakaan')}
              className="rounded-3xl bg-white p-4 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all active:scale-[0.98]"
            >
              <span className="h-9 w-9 rounded-full bg-orange-50 text-[#F96B27] flex items-center justify-center mb-3">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#0B1E45]">
                {stats.totalKecelakaan}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Data Insiden</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
