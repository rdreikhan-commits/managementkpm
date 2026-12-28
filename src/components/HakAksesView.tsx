import React, { useMemo, useState } from 'react';
import { Shield, Plus, Trash2, Eye, EyeOff, Users } from 'lucide-react';
import { ALL_PORTAL_TABS, ROLE_PRESETS } from '../constants/schema';
import { TEAM_ACCOUNT_PRESETS } from '../services/auth';
import { isManagementScopeRole } from '../services/dataScope';
import type { PortalData, PortalTabId, RoleName, UserAccessRecord } from '../types/portal';
import { StatusText } from './StatusText';

interface HakAksesViewProps {
  data: PortalData;
  currentUserEmail: string;
  activeSimulatedRole: RoleName | null;
  onChangeSimulatedRole: (role: RoleName | null) => void;
  onSaveUserAccess: (entry: {
    rowIndex?: number;
    previousEmail?: string;
    email: string;
    nama: string;
    password?: string;
    role: RoleName;
    allowedTabs: PortalTabId[];
    status: 'AKTIF' | 'NONAKTIF';
  }) => void;
  onProvisionTeamPack?: (input: { password: string; roles: RoleName[] }) => void;
  onDeleteUserAccess?: (email: string) => void;
}

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-2xl bg-[#F3F7FD] border border-transparent focus:border-[#0B5ED7] focus:bg-white px-3.5 py-2.5 text-sm text-[#0B1E45] focus:outline-none transition-colors';

export const HakAksesView: React.FC<HakAksesViewProps> = ({
  data,
  currentUserEmail,
  activeSimulatedRole,
  onChangeSimulatedRole,
  onSaveUserAccess,
  onProvisionTeamPack,
  onDeleteUserAccess,
}) => {
  const [editingRow, setEditingRow] = useState<number | undefined>(undefined);
  const [previousEmail, setPreviousEmail] = useState<string | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [nama, setNama] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [role, setRole] = useState<RoleName>('MEKANIK');
  const [allowedTabs, setAllowedTabs] = useState<PortalTabId[]>(ROLE_PRESETS.MEKANIK.tabs);
  const [status, setStatus] = useState<'AKTIF' | 'NONAKTIF'>('AKTIF');
  const [roleFilter, setRoleFilter] = useState<'ALL' | RoleName>('ALL');

  // Team pack generator state
  const missingPresets = useMemo(() => {
    const existingEmails = new Set(data.hakAkses.map((u) => u.email.trim().toLowerCase()));
    const hasAdmin = data.hakAkses.some((u) => u.role === 'SUPER_ADMIN');
    return TEAM_ACCOUNT_PRESETS.filter((preset) => {
      if (existingEmails.has(preset.email.toLowerCase())) return false;
      if (preset.role === 'SUPER_ADMIN' && hasAdmin) return false;
      return true;
    });
  }, [data.hakAkses]);

  const [packRoles, setPackRoles] = useState<RoleName[]>(() =>
    TEAM_ACCOUNT_PRESETS.map((p) => p.role)
  );
  const [packPassword, setPackPassword] = useState('');
  const [packConfirm, setPackConfirm] = useState('');
  const [showPackPassword, setShowPackPassword] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);

  const selectedMissingRoles = useMemo(
    () => missingPresets.filter((p) => packRoles.includes(p.role)).map((p) => p.role),
    [missingPresets, packRoles]
  );

  const filteredAccounts =
    roleFilter === 'ALL'
      ? data.hakAkses
      : data.hakAkses.filter((u) => u.role === roleFilter);

  const handleRolePresetChange = (nextRole: RoleName) => {
    setRole(nextRole);
    setAllowedTabs([...ROLE_PRESETS[nextRole].tabs]);
  };

  const toggleTabPermission = (tabId: PortalTabId) => {
    setAllowedTabs((prev) =>
      prev.includes(tabId) ? prev.filter((id) => id !== tabId) : [...prev, tabId]
    );
  };

  const togglePackRole = (targetRole: RoleName) => {
    setPackRoles((prev) =>
      prev.includes(targetRole) ? prev.filter((r) => r !== targetRole) : [...prev, targetRole]
    );
    setPackError(null);
  };

  const handlePackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPackError(null);
    if (!onProvisionTeamPack) return;
    if (selectedMissingRoles.length === 0) {
      setPackError('Pilih minimal 1 jabatan yang belum memiliki akun.');
      return;
    }
    if (packPassword.length < 6) {
      setPackError('Kata sandi paket akun minimal 6 karakter.');
      return;
    }
    if (packPassword !== packConfirm) {
      setPackError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    onProvisionTeamPack({ password: packPassword, roles: selectedMissingRoles });
    setPackPassword('');
    setPackConfirm('');
  };

  const resetForm = () => {
    setEditingRow(undefined);
    setPreviousEmail(undefined);
    setEmail('');
    setNama('');
    setPassword('');
    setFormError(null);
  };

  const handleEdit = (rec: UserAccessRecord) => {
    setEditingRow(rec.rowIndex);
    setPreviousEmail(rec.email);
    setEmail(rec.email);
    setNama(rec.nama);
    setPassword('');
    setRole(rec.role);
    setAllowedTabs(rec.allowedTabs);
    setStatus(rec.status);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim()) {
      setFormError('Email atau username wajib diisi.');
      return;
    }
    if (/\s/.test(email.trim())) {
      setFormError('Email atau username tidak boleh mengandung spasi.');
      return;
    }
    if (!nama.trim() || nama.trim().length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!editingRow && password.length < 6) {
      setFormError('Kata sandi akun baru minimal 6 karakter.');
      return;
    }
    if (editingRow && password.length > 0 && password.length < 6) {
      setFormError('Kata sandi baru minimal 6 karakter (kosongkan jika tidak diubah).');
      return;
    }

    onSaveUserAccess({
      rowIndex: editingRow,
      previousEmail,
      email: email.trim().toLowerCase(),
      nama: nama.trim(),
      password: password || undefined,
      role,
      allowedTabs: allowedTabs.length > 0 ? allowedTabs : ['dashboard'],
      status,
    });
    resetForm();
  };

  return (
    <div className="space-y-5">
      {/* Simulasi Pratinjau Role */}
      <div className="rounded-[26px] bg-gradient-to-br from-[#082357] via-[#003B99] to-[#0B5ED7] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-sm font-extrabold text-white">Hak Akses &amp; Akun Pengguna</h2>
          <p className="text-xs text-blue-100/80 mt-0.5 font-mono">{currentUserEmail}</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            aria-label="Pratinjau Role"
            value={activeSimulatedRole || ''}
            onChange={(e) =>
              onChangeSimulatedRole(e.target.value ? (e.target.value as RoleName) : null)
            }
            className="w-full sm:w-auto min-h-[44px] rounded-full bg-white text-[#0B1E45] px-4 py-2 text-xs font-bold focus:outline-none"
          >
            <option value="">Pratinjau: Akses Asli Akun</option>
            {(Object.keys(ROLE_PRESETS) as RoleName[]).map((rKey) => (
              <option key={rKey} value={rKey}>
                Pratinjau: {ROLE_PRESETS[rKey].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Generator Paket Akun Tim (muncul bila masih ada jabatan yang belum punya akun preset) */}
      {onProvisionTeamPack && missingPresets.length > 0 && (
        <form
          onSubmit={handlePackSubmit}
          className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm border border-[#0B5ED7]/15 space-y-4"
          noValidate
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-2xl bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
                <Users className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[#0B1E45]">
                  Buat Paket Akun Jabatan Sekaligus
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tersedia {missingPresets.length} jabatan yang belum memiliki akun standar KPM Trans.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setPackRoles(
                  selectedMissingRoles.length === missingPresets.length
                    ? []
                    : missingPresets.map((p) => p.role)
                )
              }
              className="min-h-[36px] px-3 rounded-xl text-xs font-bold text-[#0B5ED7] hover:bg-[#EBF2FC] transition-colors whitespace-nowrap"
            >
              {selectedMissingRoles.length === missingPresets.length
                ? 'Batalkan Semua'
                : 'Pilih Semua'}
            </button>
          </div>

          {packError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700"
            >
              {packError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {missingPresets.map((preset) => {
              const checked = packRoles.includes(preset.role);
              const isMgmt = isManagementScopeRole(preset.role);
              return (
                <label
                  key={preset.role}
                  className={`flex items-start gap-2.5 rounded-2xl px-3.5 py-3 cursor-pointer border transition-colors min-h-[54px] ${
                    checked
                      ? 'bg-[#F3F7FD] border-[#0B5ED7]/40'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePackRole(preset.role)}
                    className="mt-1 h-4 w-4 accent-[#0B5ED7] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0B1E45] truncate">
                      {ROLE_PRESETS[preset.role].label}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">{preset.email}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isMgmt ? 'Dasbor Pusat' : 'Data Sendiri · Masuk ke Pusat'}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label
                htmlFor="pack-password"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Kata Sandi Awal Paket
              </label>
              <div className="relative">
                <input
                  id="pack-password"
                  type={showPackPassword ? 'text' : 'password'}
                  value={packPassword}
                  onChange={(e) => {
                    setPackPassword(e.target.value);
                    setPackError(null);
                  }}
                  placeholder="Minimal 6 karakter"
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPackPassword((p) => !p)}
                  aria-label={showPackPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg text-slate-500 hover:text-[#0B5ED7] inline-flex items-center justify-center"
                >
                  {showPackPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="pack-confirm"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Konfirmasi Kata Sandi
              </label>
              <input
                id="pack-confirm"
                type={showPackPassword ? 'text' : 'password'}
                value={packConfirm}
                onChange={(e) => {
                  setPackConfirm(e.target.value);
                  setPackError(null);
                }}
                placeholder="Ulangi kata sandi"
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <Users className="h-4 w-4" />
              <span>Buat {selectedMissingRoles.length} Akun Sekarang</span>
            </button>
          </div>
        </form>
      )}

      {/* Form Tambah / Ubah Hak Akses */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm space-y-5"
        noValidate
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-extrabold text-[#0B1E45]">
            {editingRow ? 'Ubah Akun & Hak Akses' : 'Tambah Akun Staf Satuan'}
          </h3>
          {editingRow && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-[#F96B27] hover:text-[#E25818]"
            >
              Batal Edit
            </button>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="akses-email" className="block text-xs font-bold text-slate-700 mb-1.5">
              Email / Username
            </label>
            <input
              id="akses-email"
              type="text"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mekanik@kpmtrans.co.id"
              required
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="akses-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="akses-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama petugas / staf"
              required
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="akses-password" className="block text-xs font-bold text-slate-700 mb-1.5">
              {editingRow ? 'Password Baru (Opsional)' : 'Kata Sandi'}
            </label>
            <div className="relative">
              <input
                id="akses-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingRow ? 'Kosongkan jika tetap' : 'Min. 6 karakter'}
                className={`${INPUT_CLASS} pr-10`}
                required={!editingRow}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg text-slate-500 hover:text-[#0B5ED7] inline-flex items-center justify-center"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="akses-role" className="block text-xs font-bold text-slate-700 mb-1.5">
              Role
            </label>
            <select
              id="akses-role"
              value={role}
              onChange={(e) => handleRolePresetChange(e.target.value as RoleName)}
              className={INPUT_CLASS}
            >
              {(Object.keys(ROLE_PRESETS) as RoleName[]).map((rKey) => (
                <option key={rKey} value={rKey}>
                  {ROLE_PRESETS[rKey].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="akses-status" className="block text-xs font-bold text-slate-700 mb-1.5">
              Status Akun
            </label>
            <select
              id="akses-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'AKTIF' | 'NONAKTIF')}
              className={INPUT_CLASS}
            >
              <option value="AKTIF">AKTIF</option>
              <option value="NONAKTIF">NONAKTIF</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-slate-600 bg-[#F3F7FD] rounded-2xl px-4 py-2.5">
          <strong className="text-[#0B1E45]">{ROLE_PRESETS[role].label}</strong> ·{' '}
          {isManagementScopeRole(role)
            ? 'Cakupan Data: Dasbor Pusat (Semua Akun)'
            : 'Cakupan Data: Data Akun Sendiri (Masuk ke Dasbor Pusat)'}{' '}
          · {ROLE_PRESETS[role].description}
        </p>

        <div>
          <p className="text-xs font-bold text-slate-700 mb-2.5">
            Izin Menu ({allowedTabs.length}/{ALL_PORTAL_TABS.length})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {ALL_PORTAL_TABS.map((tab) => {
              const checked = allowedTabs.includes(tab.id);
              return (
                <label
                  key={tab.id}
                  className={`flex items-center gap-2.5 min-h-[44px] rounded-2xl px-3.5 py-2.5 text-xs font-bold cursor-pointer transition-all ${
                    checked
                      ? 'bg-[#0B5ED7] text-white shadow-xs'
                      : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#EBF2FC]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTabPermission(tab.id)}
                    className="accent-[#F96B27]"
                  />
                  <span className="truncate">{tab.shortLabel}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#003B99] rounded-full transition-all active:scale-[0.98]"
          >
            {editingRow ? <Shield className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{editingRow ? 'Perbarui Akun' : 'Simpan Akun'}</span>
          </button>
        </div>
      </form>

      {/* Daftar Pengguna Terdaftar */}
      <div className="rounded-[26px] bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0B1E45]">
              Pengguna Terdaftar ({filteredAccounts.length})
            </h3>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={`min-h-[36px] px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                roleFilter === 'ALL'
                  ? 'bg-[#0B5ED7] text-white'
                  : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#EBF2FC]'
              }`}
            >
              Semua ({data.hakAkses.length})
            </button>
            {(Object.keys(ROLE_PRESETS) as RoleName[]).map((rKey) => {
              const count = data.hakAkses.filter((u) => u.role === rKey).length;
              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => setRoleFilter(rKey)}
                  className={`min-h-[36px] px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                    roleFilter === rKey
                      ? 'bg-[#0B5ED7] text-white'
                      : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#EBF2FC]'
                  }`}
                >
                  {ROLE_PRESETS[rKey].label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:hidden divide-y divide-slate-100 px-4">
          {filteredAccounts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada akun pada kategori ini.
            </p>
          ) : (
            filteredAccounts.map((u) => {
              const isSelf = u.email.toLowerCase() === currentUserEmail.toLowerCase();
              const isMgmt = isManagementScopeRole(u.role);
              return (
                <div key={`${u.email}-${u.rowIndex}`} className="py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#0B1E45] truncate">
                      {u.nama} {isSelf ? '(Anda)' : ''}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">{u.email}</p>
                    <p className="text-xs font-semibold text-[#003B99] mt-0.5">
                      {ROLE_PRESETS[u.role]?.label || u.role} · {u.allowedTabs.length} menu
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isMgmt ? 'Dasbor Pusat (Semua Akun)' : 'Data Sendiri · Masuk ke Pusat'}
                    </p>
                    <div className="mt-1">
                      <StatusText status={u.status} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(u)}
                      className="min-h-[40px] px-4 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-all active:scale-95"
                    >
                      Edit
                    </button>
                    {!isSelf && onDeleteUserAccess && (
                      <button
                        type="button"
                        onClick={() => onDeleteUserAccess(u.email)}
                        aria-label={`Hapus akun ${u.nama}`}
                        className="h-10 w-10 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F7FD] font-bold text-slate-600">
                <th className="px-4 py-3.5">Pengguna</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Cakupan Data</th>
                <th className="px-4 py-3.5">Izin Menu</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Belum ada akun pada kategori ini.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((u) => {
                  const isSelf = u.email.toLowerCase() === currentUserEmail.toLowerCase();
                  const isMgmt = isManagementScopeRole(u.role);
                  return (
                    <tr key={`${u.email}-${u.rowIndex}`} className="hover:bg-[#F3F7FD]/70">
                      <td className="px-4 py-3.5">
                        <div className="font-extrabold text-[#0B1E45]">
                          {u.nama} {isSelf ? '(Anda)' : ''}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#003B99]">
                        {ROLE_PRESETS[u.role]?.label || u.role}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {isMgmt ? 'Dasbor Pusat (Semua Akun)' : 'Data Sendiri · Masuk ke Pusat'}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-xs">
                        {u.allowedTabs.length} menu ({u.allowedTabs.slice(0, 3).join(', ')}
                        {u.allowedTabs.length > 3 ? '...' : ''})
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText status={u.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(u)}
                            className="px-3.5 py-2 text-xs font-bold bg-[#EBF2FC] hover:bg-[#0B5ED7] text-[#003B99] hover:text-white rounded-full transition-all active:scale-95"
                          >
                            Edit
                          </button>
                          {!isSelf && onDeleteUserAccess && (
                            <button
                              type="button"
                              onClick={() => onDeleteUserAccess(u.email)}
                              aria-label={`Hapus akun ${u.nama}`}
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
    </div>
  );
};
