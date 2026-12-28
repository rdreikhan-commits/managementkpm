import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  User as UserIcon,
  UserPlus,
  LogIn,
  ArrowRight,
  Briefcase,
  Users,
} from 'lucide-react';
import { ROLE_PRESETS } from '../constants/schema';
import { TEAM_ACCOUNT_PRESETS } from '../services/auth';
import { isManagementScopeRole } from '../services/dataScope';
import type { RoleName } from '../types/portal';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutScreenProps {
  canRegisterSuperAdmin: boolean;
  missingTeamRoles: RoleName[];
  onSignIn: (identifier: string, password: string) => Promise<void>;
  onRegister: (input: {
    nama: string;
    identifier: string;
    password: string;
    role: RoleName;
  }) => Promise<void>;
  onProvisionTeamPack: (input: { password: string; roles: RoleName[] }) => Promise<void>;
  isSubmitting: boolean;
  notice: string | null;
}

type AuthMode = 'login' | 'register';
type RegisterSubMode = 'single' | 'team_pack';

const INPUT_CLASS =
  'w-full min-h-[48px] rounded-2xl bg-[#F3F7FD] border border-[#DCE6F5] focus:border-[#0B5ED7] focus:bg-white pl-11 pr-4 py-2.5 text-sm text-[#0B1E45] placeholder:text-slate-400 focus:outline-none transition-colors';

export const SignedOutScreen: React.FC<SignedOutScreenProps> = ({
  canRegisterSuperAdmin,
  missingTeamRoles,
  onSignIn,
  onRegister,
  onProvisionTeamPack,
  isSubmitting,
  notice,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [registerSubMode, setRegisterSubMode] = useState<RegisterSubMode>('single');
  const [nama, setNama] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectableRoles = useMemo<RoleName[]>(() => {
    const allRoles = Object.keys(ROLE_PRESETS) as RoleName[];
    return canRegisterSuperAdmin ? allRoles : allRoles.filter((r) => r !== 'SUPER_ADMIN');
  }, [canRegisterSuperAdmin]);

  const [role, setRole] = useState<RoleName>(() =>
    canRegisterSuperAdmin ? 'SUPER_ADMIN' : 'MEKANIK'
  );

  const availablePackPresets = useMemo(
    () => TEAM_ACCOUNT_PRESETS.filter((p) => missingTeamRoles.includes(p.role)),
    [missingTeamRoles]
  );

  const [selectedPackRoles, setSelectedPackRoles] = useState<RoleName[]>(() =>
    TEAM_ACCOUNT_PRESETS.filter((p) => missingTeamRoles.includes(p.role)).map((p) => p.role)
  );

  useEffect(() => {
    if (!selectableRoles.includes(role)) {
      setRole(selectableRoles[0] || 'MEKANIK');
    }
  }, [selectableRoles, role]);

  useEffect(() => {
    setSelectedPackRoles(availablePackPresets.map((p) => p.role));
    if (availablePackPresets.length === 0 && registerSubMode === 'team_pack') {
      setRegisterSubMode('single');
    }
  }, [availablePackPresets, registerSubMode]);

  const displayedError = localError || notice;
  const activeRolePreset = ROLE_PRESETS[role];
  const canShowTeamPack = canRegisterSuperAdmin && availablePackPresets.length > 0;

  const handleSwitchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const togglePackRole = (targetRole: RoleName) => {
    setSelectedPackRoles((prev) =>
      prev.includes(targetRole) ? prev.filter((r) => r !== targetRole) : [...prev, targetRole]
    );
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (mode === 'register' && registerSubMode === 'team_pack' && canShowTeamPack) {
      if (selectedPackRoles.length === 0) {
        setLocalError('Pilih minimal 1 jabatan untuk dibuatkan akun.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Kata sandi awal minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      try {
        await onProvisionTeamPack({ password, roles: selectedPackRoles });
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Gagal membuat paket akun tim.');
      }
      return;
    }

    if (mode === 'register') {
      if (nama.trim().length < 2) {
        setLocalError('Nama lengkap minimal 2 karakter.');
        return;
      }
      if (!identifier.trim()) {
        setLocalError('Email atau username wajib diisi.');
        return;
      }
      if (/\s/.test(identifier.trim())) {
        setLocalError('Email atau username tidak boleh mengandung spasi.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      try {
        await onRegister({
          nama: nama.trim(),
          identifier: identifier.trim(),
          password,
          role,
        });
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
      }
      return;
    }

    if (!identifier.trim() || !password) {
      setLocalError('Email/username dan kata sandi wajib diisi.');
      return;
    }

    try {
      await onSignIn(identifier.trim(), password);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Email/username atau kata sandi salah.');
    }
  };

  const isPackMode = mode === 'register' && registerSubMode === 'team_pack' && canShowTeamPack;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#003B99] via-[#0B5ED7] to-[#1D7BFF] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-[32px] bg-white shadow-2xl shadow-[#001F5C]/35 overflow-hidden animate-kpm-modal">
        {/* KPM Trans Official Fleet Banner */}
        <div className="relative bg-gradient-to-b from-[#0A54C9] to-[#003B99] overflow-hidden">
          <img
            src="/assets/aistudio/outlet-default_ea4d4b3b.webp"
            alt="Armada KPM Trans"
            className="w-full h-36 sm:h-40 object-cover object-center animate-kpm-float"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
        </div>

        <div className="px-6 sm:px-8 pb-7 pt-1">
          <div className="text-center">
            <p className="text-xs font-extrabold tracking-widest uppercase text-[#F96B27]">
              KPM TRANS
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0B1E45]">
              Portal Maintenance
            </h1>
          </div>

          {/* Segmented Toggle: Masuk / Daftar */}
          <div
            role="tablist"
            aria-label="Pilih Masuk atau Daftar"
            className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#EBF2FC] p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleSwitchMode('login')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#0B5ED7] text-white shadow-sm'
                  : 'text-[#003B99] hover:bg-white/60'
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>Masuk</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => handleSwitchMode('register')}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[#F96B27] text-white shadow-sm'
                  : 'text-[#003B99] hover:bg-white/60'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              <span>Daftar</span>
            </button>
          </div>

          {/* Sub-mode selector inside Daftar when initial 7-role team pack is available */}
          {mode === 'register' && canShowTeamPack && (
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3F7FD] p-1 border border-[#DCE6F5]">
              <button
                type="button"
                onClick={() => {
                  setRegisterSubMode('single');
                  setLocalError(null);
                }}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition-colors whitespace-nowrap ${
                  registerSubMode === 'single'
                    ? 'bg-white text-[#0B1E45] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1E45]'
                }`}
              >
                Daftar 1 Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegisterSubMode('team_pack');
                  setLocalError(null);
                }}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  registerSubMode === 'team_pack'
                    ? 'bg-white text-[#0B5ED7] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1E45]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Paket {availablePackPresets.length} Akun Tim</span>
              </button>
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700 text-left leading-relaxed"
            >
              {displayedError}
            </div>
          )}

          <form
            key={`${mode}-${registerSubMode}`}
            onSubmit={handleSubmit}
            className="mt-4 space-y-3.5 animate-kpm-enter"
            noValidate
          >
            {isPackMode ? (
              <>
                <div className="rounded-2xl border border-[#DCE6F5] bg-[#F8FAFE] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-[#0B1E45]">
                      Pilih Akun Jabatan ({selectedPackRoles.length}/{availablePackPresets.length})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPackRoles(
                          selectedPackRoles.length === availablePackPresets.length
                            ? []
                            : availablePackPresets.map((p) => p.role)
                        )
                      }
                      className="text-[11px] font-bold text-[#0B5ED7] hover:text-[#003B99]"
                    >
                      {selectedPackRoles.length === availablePackPresets.length
                        ? 'Hapus Semua'
                        : 'Pilih Semua'}
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-200/70 pr-1">
                    {availablePackPresets.map((preset) => {
                      const checked = selectedPackRoles.includes(preset.role);
                      const isMgmt = isManagementScopeRole(preset.role);
                      return (
                        <label
                          key={preset.role}
                          className="flex items-start gap-2.5 py-2 cursor-pointer min-h-[44px]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePackRole(preset.role)}
                            className="mt-1 h-4 w-4 accent-[#0B5ED7] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1E45] leading-snug">
                              {ROLE_PRESETS[preset.role].label}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              {preset.email} · {isMgmt ? 'Dasbor Pusat' : 'Data Sendiri'}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-nama"
                        className="block text-xs font-bold text-[#0B1E45] mb-1.5"
                      >
                        Nama Lengkap
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none h-4 w-4 text-[#0B5ED7] absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-nama"
                          type="text"
                          autoComplete="name"
                          value={nama}
                          onChange={(e) => {
                            setNama(e.target.value);
                            setLocalError(null);
                          }}
                          placeholder="Masukkan nama lengkap"
                          className={INPUT_CLASS}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-role"
                        className="block text-xs font-bold text-[#0B1E45] mb-1.5"
                      >
                        Jenis Akun / Jabatan
                      </label>
                      <div className="relative">
                        <Briefcase className="pointer-events-none h-4 w-4 text-[#F96B27] absolute left-4 top-1/2 -translate-y-1/2" />
                        <select
                          id="auth-role"
                          value={role}
                          onChange={(e) => {
                            setRole(e.target.value as RoleName);
                            setLocalError(null);
                          }}
                          className={`${INPUT_CLASS} font-bold appearance-none cursor-pointer`}
                        >
                          {selectableRoles.map((rKey) => (
                            <option key={rKey} value={rKey}>
                              {ROLE_PRESETS[rKey].label} ({ROLE_PRESETS[rKey].tabs.length} menu)
                            </option>
                          ))}
                        </select>
                      </div>
                      {activeRolePreset && (
                        <p className="mt-1.5 text-[11px] text-slate-500 leading-snug px-1">
                          {isManagementScopeRole(role)
                            ? 'Dasbor Pusat (Semua Akun) · '
                            : 'Data Akun Sendiri (Masuk ke Dasbor Pusat) · '}
                          {activeRolePreset.description}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-identifier"
                    className="block text-xs font-bold text-[#0B1E45] mb-1.5"
                  >
                    Email atau Username
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none h-4 w-4 text-[#0B5ED7] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-identifier"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder={
                        mode === 'register'
                          ? 'contoh: nama@kpmtrans.co.id'
                          : 'Masukkan email atau username'
                      }
                      className={INPUT_CLASS}
                      required
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold text-[#0B1E45] mb-1.5"
              >
                {isPackMode ? 'Kata Sandi Awal untuk Paket Akun' : 'Kata Sandi'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none h-4 w-4 text-[#0B5ED7] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                  className={`${INPUT_CLASS} pr-12`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-xl text-slate-500 hover:text-[#0B5ED7] hover:bg-[#EBF2FC] inline-flex items-center justify-center transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-bold text-[#0B1E45] mb-1.5"
                >
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none h-4 w-4 text-[#0B5ED7] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Ulangi kata sandi"
                    className={INPUT_CLASS}
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`mt-2 w-full min-h-[50px] rounded-2xl text-white text-sm font-extrabold shadow-lg inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 ${
                mode === 'register'
                  ? 'bg-[#F96B27] hover:bg-[#E25818] shadow-[#F96B27]/25'
                  : 'bg-[#0B5ED7] hover:bg-[#003B99] shadow-[#0B5ED7]/25'
              }`}
            >
              <span>
                {isSubmitting
                  ? 'Memproses...'
                  : isPackMode
                  ? `Buat ${selectedPackRoles.length} Akun & Masuk`
                  : mode === 'register'
                  ? 'Daftar & Masuk'
                  : 'Masuk ke Portal'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-slate-600">
            {mode === 'login' ? (
              <p>
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  className="font-extrabold text-[#F96B27] hover:text-[#E25818] underline underline-offset-2"
                >
                  Daftar atau buat paket tim
                </button>
              </p>
            ) : (
              <p>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  className="font-extrabold text-[#0B5ED7] hover:text-[#003B99] underline underline-offset-2"
                >
                  Masuk sekarang
                </button>
              </p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col items-center">
            <PWAInstallButton variant="inline" />
          </div>
        </div>
      </div>
    </div>
  );
};
