import React, { useMemo, useState } from 'react';
import { Search, History } from 'lucide-react';
import type { PortalData } from '../types/portal';

interface LogAktivitasViewProps {
  data: PortalData;
}

export const LogAktivitasView: React.FC<LogAktivitasViewProps> = ({ data }) => {
  const [search, setSearch] = useState('');
  const [modulFilter, setModulFilter] = useState('ALL');

  const modules = useMemo(() => {
    const set = new Set<string>();
    data.userLog.forEach((l) => {
      if (l.modul) set.add(l.modul);
    });
    return Array.from(set).sort();
  }, [data.userLog]);

  const latest30 = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.userLog]
      .reverse()
      .filter((l) => {
        if (modulFilter !== 'ALL' && l.modul !== modulFilter) return false;
        if (!q) return true;
        return (
          l.idLog.toLowerCase().includes(q) ||
          l.aktivitas.toLowerCase().includes(q) ||
          l.emailUser.toLowerCase().includes(q) ||
          l.idData.toLowerCase().includes(q) ||
          l.keterangan.toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [data.userLog, search, modulFilter]);

  return (
    <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-base font-extrabold text-[#0B1E45]">
          Log Aktivitas ({latest30.length})
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari aktivitas, user, ID..."
              className="w-full sm:w-52 min-h-[42px] pl-10 pr-3.5 py-2 text-xs bg-[#F3F7FD] rounded-full focus:bg-white focus:ring-2 focus:ring-[#0B5ED7]/20 focus:outline-none text-[#0B1E45]"
            />
          </div>
          <select
            value={modulFilter}
            onChange={(e) => setModulFilter(e.target.value)}
            className="min-h-[42px] px-4 py-2 text-xs font-bold bg-[#F3F7FD] rounded-full text-[#0B1E45] focus:outline-none"
          >
            <option value="ALL">Semua Modul</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mobile Activity Cards */}
      <div className="md:hidden divide-y divide-slate-100 px-4">
        {latest30.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            Belum ada catatan aktivitas.
          </p>
        ) : (
          latest30.map((l) => (
            <div key={l.idLog} className="py-4 flex items-start gap-3">
              <span className="h-10 w-10 rounded-full bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0 mt-0.5">
                <History className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#0B1E45] truncate">
                    {l.aktivitas} · <span className="font-mono text-[#003B99]">{l.idData}</span>
                  </p>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">{l.modul}</span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{l.keterangan}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">
                  {l.tanggalAktivitas} · {l.namaUser}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F3F7FD] font-bold text-slate-600">
              <th className="px-4 py-3.5 whitespace-nowrap">ID Log</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Waktu (WIB)</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Pengguna</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Aktivitas</th>
              <th className="px-4 py-3.5 whitespace-nowrap">Modul</th>
              <th className="px-4 py-3.5 whitespace-nowrap">ID Data</th>
              <th className="px-4 py-3.5">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {latest30.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                  Belum ada catatan aktivitas.
                </td>
              </tr>
            ) : (
              latest30.map((l) => (
                <tr key={l.idLog} className="hover:bg-[#F3F7FD]/70">
                  <td className="px-4 py-3.5 font-mono font-bold text-[#0B1E45] whitespace-nowrap">
                    {l.idLog}
                  </td>
                  <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {l.tanggalAktivitas}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="font-bold text-[#0B1E45]">{l.namaUser}</div>
                    <div className="text-[11px] text-slate-500">{l.emailUser}</div>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-[#0B1E45] whitespace-nowrap">
                    {l.aktivitas}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600 whitespace-nowrap">{l.modul}</td>
                  <td className="px-4 py-3.5 font-mono font-bold text-[#003B99] whitespace-nowrap">
                    {l.idData}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{l.keterangan}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
