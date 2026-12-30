import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Wrench,
  ClipboardCheck,
  UserCheck,
  Award,
  Truck,
  Users,
  AlertTriangle,
  History,
  Shield,
  DatabaseBackup,
  LogOut,
  LayoutGrid,
  X,
  HardDrive,
  Database,
  BadgeCheck,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Download,
} from 'lucide-react';
import { ALL_PORTAL_TABS, ROLE_PRESETS } from './constants/schema';
import type {
  AuthUser,
  ConfirmRequest,
  DriverRecord,
  PortalData,
  PortalTabId,
  RepairRecord,
  RoleName,
  ToastItem,
  VehicleRecord,
} from './types/portal';
import {
  deleteLocalAccount,
  getActiveSession,
  getMissingTeamPresets,
  hasSuperAdmin,
  loadStoredAccounts,
  provisionTeamAccountPack,
  registerLocalAccount,
  replaceStoredAccounts,
  signInWithCredentials,
  signOutLocal,
  upsertLocalAccount,
} from './services/auth';
import {
  getAccountContributionCounts,
  isManagementScopeRole,
  scopePortalDataForAccount,
} from './services/dataScope';
import {
  addLocalEvaluasiPengemudi,
  addLocalInspeksiMobil,
  addLocalInspeksiPengemudi,
  addLocalInvestigasi,
  addLocalKecelakaan,
  addLocalKendaraan,
  addLocalPembayaran,
  addLocalPerbaikan,
  addLocalSupir,
  addLocalTanggungJawab,
  buildEmptyPortalData,
  buildSeededPortalData,
  clearLocalPortalData,
  completeLocalPerbaikan,
  deleteLocalKendaraan,
  deleteLocalSupir,
  initializeLocalDatabase,
  isAllowedEvidenceMime,
  loadLocalPortalData,
  mergeAccountsIntoPortalData,
  restoreLocalBackup,
  saveLocalPortalData,
  updateLocalKendaraan,
  updateLocalSupir,
  updateLocalSupirStatus,
  updateLocalVehicleStatus,
} from './services/localStore';
import {
  chooseBestPortalSnapshot,
  fetchPersistedBootstrap,
  getLocalPortalUpdatedAt,
  mergePersistedAccounts,
  savePersistedAccounts,
  savePersistedPortalData,
  setLocalPortalUpdatedAt,
} from './services/persistentClient';
import { formatRupiah } from './services/sheetsApi';
import type { SingleExportSheetKey } from './utils/excelExport';
import { SignedOutScreen } from './components/SignedOutScreen';
import { ConfirmModal } from './components/ConfirmModal';
import { ToastContainer } from './components/ToastContainer';
import { StatusText } from './components/StatusText';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  TeamPackSummaryModal,
  type ProvisionedAccountSummary,
} from './components/TeamPackSummaryModal';
import { DashboardView } from './components/DashboardView';
import { PerbaikanView } from './components/PerbaikanView';
import { InspeksiMobilView } from './components/InspeksiMobilView';
import { InspeksiPengemudiView } from './components/InspeksiPengemudiView';
import { EvaluasiPengemudiView } from './components/EvaluasiPengemudiView';
import { MasterArmadaView } from './components/MasterArmadaView';
import { MasterSupirView } from './components/MasterSupirView';
import { KecelakaanView } from './components/KecelakaanView';
import { LogAktivitasView } from './components/LogAktivitasView';
import { HakAksesView } from './components/HakAksesView';
import { BackupSyncView } from './components/BackupSyncView';
import { SuratJalanModal } from './components/SuratJalanModal';
import {
  createSuratJalanFromDriverInspection,
  createSuratJalanFromVehicleInspection,
  type SuratJalanData,
} from './utils/qrAndCards';

const ACTIVE_TAB_STORAGE_KEY = 'kpm_active_tab_v1';

const TAB_ICONS: Record<PortalTabId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  perbaikan: <Wrench className="h-4 w-4 shrink-0" />,
  inspeksi_mobil: <ClipboardCheck className="h-4 w-4 shrink-0" />,
  inspeksi_pengemudi: <UserCheck className="h-4 w-4 shrink-0" />,
  evaluasi_pengemudi: <Award className="h-4 w-4 shrink-0" />,
  master_armada: <Truck className="h-4 w-4 shrink-0" />,
  master_supir: <Users className="h-4 w-4 shrink-0" />,
  kecelakaan: <AlertTriangle className="h-4 w-4 shrink-0" />,
  log_aktivitas: <History className="h-4 w-4 shrink-0" />,
  hak_akses: <Shield className="h-4 w-4 shrink-0" />,
  backup_sync: <DatabaseBackup className="h-4 w-4 shrink-0" />,
};

const MODULE_EXPORT_MAP: Partial<
  Record<
    PortalTabId,
    { key: SingleExportSheetKey; label: string; useFullData?: boolean }
  >
> = {
  perbaikan: { key: 'perbaikan', label: 'Perbaikan Armada' },
  inspeksi_mobil: { key: 'inspeksi_mobil', label: 'Inspeksi Mobil' },
  inspeksi_pengemudi: { key: 'inspeksi_pengemudi', label: 'Inspeksi Pengemudi' },
  evaluasi_pengemudi: { key: 'evaluasi_pengemudi', label: 'Evaluasi Pengemudi' },
  master_armada: { key: 'kendaraan', label: 'Master Armada', useFullData: true },
  master_supir: { key: 'supir', label: 'Master Supir', useFullData: true },
  kecelakaan: { key: 'kecelakaan', label: 'Kecelakaan & Tanggung Jawab' },
};

function readInitialTab(): PortalTabId {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get('tab') as PortalTabId | null;
    if (urlTab && ALL_PORTAL_TABS.some((t) => t.id === urlTab)) {
      return urlTab;
    }
    const saved = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY) as PortalTabId | null;
    if (saved && ALL_PORTAL_TABS.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'dashboard';
}

function readInitialQueryParam(name: string): string | null {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

function getModuleRowCount(data: PortalData, key: SingleExportSheetKey): number {
  switch (key) {
    case 'kendaraan':
      return data.kendaraan.length;
    case 'supir':
      return data.supir.length;
    case 'perbaikan':
      return data.perbaikan.length;
    case 'kecelakaan':
      return data.kecelakaan.length;
    case 'inspeksi_mobil':
      return data.inspeksiMobil.length;
    case 'inspeksi_pengemudi':
      return data.inspeksiPengemudi.length;
    case 'evaluasi_pengemudi':
      return data.evaluasiPengemudi.length;
  }
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [canRegisterSuperAdmin, setCanRegisterSuperAdmin] = useState(true);
  const [missingTeamRoles, setMissingTeamRoles] = useState<RoleName[]>(() =>
    getMissingTeamPresets().map((p) => p.role)
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('ALL');
  const [provisionedSummary, setProvisionedSummary] = useState<{
    accounts: ProvisionedAccountSummary[];
    skippedCount: number;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTabId>(readInitialTab);
  const [activeSimulatedRole, setActiveSimulatedRole] = useState<RoleName | null>(null);
  const [isAllMenusOpen, setIsAllMenusOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingModule, setIsExportingModule] = useState<'excel' | 'pdf' | null>(null);

  const [portalData, setPortalData] = useState<PortalData | null>(null);
  const [isSavingServer, setIsSavingServer] = useState(false);

  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [activeSuratJalan, setActiveSuratJalan] = useState<SuratJalanData | null>(null);
  const [initialQrUnit] = useState<string | null>(() => readInitialQueryParam('unit'));
  const [initialQrSupir] = useState<string | null>(() => readInitialQueryParam('supir'));

  const pushToast = useCallback((type: ToastItem['type'], title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncActiveSessionFromAccounts = useCallback(
    (targetUser: AuthUser | null, accounts: ReturnType<typeof loadStoredAccounts>) => {
      if (!targetUser) return true;
      const updatedAcc = accounts.find((a) => a.email === targetUser.email);
      if (!updatedAcc || updatedAcc.status !== 'AKTIF') {
        signOutLocal();
        setUser(null);
        setAuthNotice('Akun Anda telah dinonaktifkan atau dihapus.');
        return false;
      }
      if (
        updatedAcc.nama !== targetUser.displayName ||
        updatedAcc.role !== targetUser.role ||
        updatedAcc.allowedTabs.join(',') !== targetUser.allowedTabs.join(',')
      ) {
        setUser({
          ...targetUser,
          displayName: updatedAcc.nama,
          role: updatedAcc.role,
          allowedTabs: updatedAcc.allowedTabs,
          status: updatedAcc.status,
        });
      }
      return true;
    },
    []
  );

  // Hydrate persisted accounts, active session, and portal data from localStorage + Express server
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const localAccounts = loadStoredAccounts();
        const boot = await fetchPersistedBootstrap();
        if (cancelled) return;

        const serverAccounts = boot?.accounts ?? [];
        const mergedAccounts = mergePersistedAccounts(localAccounts, serverAccounts);
        replaceStoredAccounts(mergedAccounts);

        const serverEmails = new Set(serverAccounts.map((a) => a.email.trim().toLowerCase()));
        const needsAccountPush =
          mergedAccounts.length !== serverAccounts.length ||
          mergedAccounts.some((a) => !serverEmails.has(a.email.trim().toLowerCase()));
        if (needsAccountPush && mergedAccounts.length > 0) {
          void savePersistedAccounts(mergedAccounts);
        }

        setCanRegisterSuperAdmin(!hasSuperAdmin());
        setMissingTeamRoles(getMissingTeamPresets().map((p) => p.role));

        const existingSession = getActiveSession();
        if (existingSession) {
          setUser(existingSession);
        }

        const actor = existingSession
          ? { email: existingSession.email, name: existingSession.displayName }
          : undefined;
        const localData = loadLocalPortalData(undefined, actor);
        const localUpdatedAt = getLocalPortalUpdatedAt();

        const decision = chooseBestPortalSnapshot({
          localData,
          localUpdatedAt,
          serverData: boot?.portalData ?? null,
          serverUpdatedAt: boot?.updatedAt ?? null,
        });

        if (decision.shouldSaveToLocal) {
          saveLocalPortalData(decision.chosen);
          setLocalPortalUpdatedAt(boot?.updatedAt || new Date().toISOString());
        } else if (decision.shouldPushToServer) {
          void savePersistedPortalData(decision.chosen);
        }

        setPortalData(mergeAccountsIntoPortalData(decision.chosen, mergedAccounts));
      } finally {
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const syncAccountsEverywhere = useCallback(
    async (activeUserOverride?: AuthUser | null) => {
      const accounts = loadStoredAccounts();
      setCanRegisterSuperAdmin(!hasSuperAdmin());
      setMissingTeamRoles(getMissingTeamPresets().map((p) => p.role));
      setPortalData((prev) => (prev ? mergeAccountsIntoPortalData(prev, accounts) : prev));
      syncActiveSessionFromAccounts(
        activeUserOverride !== undefined ? activeUserOverride : user,
        accounts
      );
      setIsSavingServer(true);
      try {
        await savePersistedAccounts(accounts);
      } finally {
        setIsSavingServer(false);
      }
    },
    [user, syncActiveSessionFromAccounts]
  );

  const applyUpdate = useCallback(async (nextData: PortalData) => {
    const nowIso = new Date().toISOString();
    saveLocalPortalData(nextData);
    setLocalPortalUpdatedAt(nowIso);
    const refreshedLocal = loadLocalPortalData();
    setPortalData(mergeAccountsIntoPortalData(refreshedLocal, loadStoredAccounts()));
    setIsSavingServer(true);
    try {
      await savePersistedPortalData(refreshedLocal);
    } finally {
      setIsSavingServer(false);
    }
  }, []);

  const handleRegisterAccount = async (input: {
    nama: string;
    identifier: string;
    password: string;
    role: RoleName;
  }) => {
    setIsSubmittingAuth(true);
    setAuthNotice(null);
    try {
      const createdUser = await registerLocalAccount(input);
      setUser(createdUser);
      setActiveSimulatedRole(null);
      setSelectedAccountFilter('ALL');
      const nextTab = createdUser.allowedTabs[0] || 'dashboard';
      setActiveTab(nextTab);
      try {
        localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, nextTab);
      } catch {
        // ignore
      }
      await syncAccountsEverywhere(createdUser);
      const roleLabel = ROLE_PRESETS[createdUser.role]?.label || createdUser.role;
      pushToast('success', 'Pendaftaran berhasil', `${createdUser.displayName} (${roleLabel})`);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleProvisionTeamPackFromSignedOut = async (input: {
    password: string;
    roles: RoleName[];
  }) => {
    setIsSubmittingAuth(true);
    setAuthNotice(null);
    try {
      const result = await provisionTeamAccountPack({
        password: input.password,
        roles: input.roles,
        autoSignInSuperAdmin: true,
      });
      if (result.sessionUser) {
        setUser(result.sessionUser);
        setActiveSimulatedRole(null);
        setSelectedAccountFilter('ALL');
        const nextTab = result.sessionUser.allowedTabs[0] || 'dashboard';
        setActiveTab(nextTab);
        try {
          localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, nextTab);
        } catch {
          // ignore
        }
      }
      await syncAccountsEverywhere(result.sessionUser ?? null);
      setProvisionedSummary({
        accounts: result.created.map((acc) => ({
          email: acc.email,
          nama: acc.nama,
          role: acc.role,
          menuCount: acc.allowedTabs.length,
        })),
        skippedCount: result.skipped.length,
      });
      pushToast(
        'success',
        `${result.created.length} akun tim berhasil dibuat`,
        'Semua akun tersimpan permanen dan siap dibagikan ke tim.'
      );
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleSignIn = async (identifier: string, password: string) => {
    setIsSubmittingAuth(true);
    setAuthNotice(null);
    try {
      const loggedIn = await signInWithCredentials(identifier, password);
      setCanRegisterSuperAdmin(!hasSuperAdmin());
      setMissingTeamRoles(getMissingTeamPresets().map((p) => p.role));
      setUser(loggedIn);
      setActiveSimulatedRole(null);
      setSelectedAccountFilter('ALL');
      const nextTab = loggedIn.allowedTabs[0] || 'dashboard';
      setActiveTab(nextTab);
      try {
        localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, nextTab);
      } catch {
        // ignore
      }
      const actor = { email: loggedIn.email, name: loggedIn.displayName };
      setPortalData((prev) =>
        mergeAccountsIntoPortalData(prev ?? loadLocalPortalData(undefined, actor), loadStoredAccounts())
      );
      const roleLabel = ROLE_PRESETS[loggedIn.role]?.label || loggedIn.role;
      pushToast('success', 'Berhasil masuk', `${loggedIn.displayName} · ${roleLabel}`);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleSignOut = () => {
    signOutLocal();
    setUser(null);
    setIsAccountOpen(false);
    setIsAllMenusOpen(false);
    setActiveSimulatedRole(null);
    setSelectedAccountFilter('ALL');
    setCanRegisterSuperAdmin(!hasSuperAdmin());
    setMissingTeamRoles(getMissingTeamPresets().map((p) => p.role));
    setAuthNotice(null);
  };

  const userActor = useMemo(
    () => ({
      email: user?.email || 'operator@kpmtrans.local',
      name: user?.displayName || 'Operator KPM Trans',
      initials: (user?.displayName || user?.email || 'KP')
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase())
        .join(''),
    }),
    [user]
  );

  const effectiveData = useMemo(
    () => portalData ?? mergeAccountsIntoPortalData(buildEmptyPortalData(userActor), loadStoredAccounts()),
    [portalData, userActor]
  );

  const accountProfile = useMemo(() => {
    const resolvedRole: RoleName = activeSimulatedRole || user?.role || 'SUPER_ADMIN';
    const preset = ROLE_PRESETS[resolvedRole] || ROLE_PRESETS.SUPER_ADMIN;
    return {
      roleKey: resolvedRole,
      roleLabel: preset.label || resolvedRole,
      canManageArmada: preset.canManageArmada,
      canDeleteArmada: preset.canDeleteArmada,
      canManageSupir: preset.canManageSupir,
      canDeleteSupir: preset.canDeleteSupir,
      canSeeFinance: preset.canSeeFinance,
      isManagementScope: isManagementScopeRole(resolvedRole),
      status: (user?.status || 'AKTIF') as 'AKTIF' | 'NONAKTIF',
    };
  }, [user, activeSimulatedRole]);

  const scopedData = useMemo(
    () =>
      scopePortalDataForAccount(effectiveData, {
        activeRole: accountProfile.roleKey,
        actorEmail: userActor.email,
        actorName: userActor.name,
        filterAccountEmail: accountProfile.isManagementScope ? selectedAccountFilter : null,
      }),
    [
      effectiveData,
      accountProfile.roleKey,
      accountProfile.isManagementScope,
      userActor.email,
      userActor.name,
      selectedAccountFilter,
    ]
  );

  const accountContributions = useMemo(
    () => (accountProfile.isManagementScope ? getAccountContributionCounts(effectiveData) : {}),
    [effectiveData, accountProfile.isManagementScope]
  );

  const allowedTabs = useMemo<PortalTabId[]>(() => {
    if (activeSimulatedRole) {
      const tabs = ROLE_PRESETS[activeSimulatedRole].tabs;
      return Array.from(new Set([...tabs, 'hak_akses']));
    }
    if (user?.role === 'SUPER_ADMIN') {
      return ALL_PORTAL_TABS.map((t) => t.id);
    }
    if (user?.allowedTabs && user.allowedTabs.length > 0) {
      return user.allowedTabs;
    }
    return ['dashboard'];
  }, [user, activeSimulatedRole]);

  const visibleTabs = useMemo(
    () => ALL_PORTAL_TABS.filter((t) => allowedTabs.includes(t.id)),
    [allowedTabs]
  );

  useEffect(() => {
    if (!allowedTabs.includes(activeTab) && visibleTabs.length > 0) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [allowedTabs, activeTab, visibleTabs]);

  const handleSelectTab = (tab: PortalTabId) => {
    setActiveTab(tab);
    try {
      localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
    } catch {
      // ignore
    }
    setIsAllMenusOpen(false);
    setIsAccountOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Quick Export Handlers (Full & Per-Module Excel + PDF) ---

  const exportSourceFull = accountProfile.isManagementScope ? effectiveData : scopedData;

  const handleQuickExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { exportPortalToExcel } = await import('./utils/excelExport');
      const filename = await exportPortalToExcel(exportSourceFull);
      pushToast('success', 'File Excel (.XLSX) diunduh', filename);
    } catch (err) {
      pushToast(
        'error',
        'Gagal mengekspor Excel',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleQuickExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const { exportPortalToPdf } = await import('./utils/pdfExport');
      const filename = exportPortalToPdf(exportSourceFull);
      pushToast('success', 'Laporan PDF (.PDF) diunduh', filename);
    } catch (err) {
      pushToast(
        'error',
        'Gagal mengekspor PDF',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const activeModuleExport = MODULE_EXPORT_MAP[activeTab];

  const handleExportActiveModule = async (format: 'excel' | 'pdf') => {
    if (!activeModuleExport) return;
    setIsExportingModule(format);
    const dataset = activeModuleExport.useFullData ? effectiveData : scopedData;
    try {
      if (format === 'excel') {
        const { exportSingleSheetToExcel } = await import('./utils/excelExport');
        const filename = await exportSingleSheetToExcel(dataset, activeModuleExport.key);
        pushToast('success', `Excel ${activeModuleExport.label} diunduh`, filename);
      } else {
        const { exportSingleSheetToPdf } = await import('./utils/pdfExport');
        const filename = exportSingleSheetToPdf(dataset, activeModuleExport.key);
        pushToast('success', `PDF ${activeModuleExport.label} diunduh`, filename);
      }
    } catch (err) {
      pushToast(
        'error',
        `Gagal mengunduh ${format.toUpperCase()}`,
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setIsExportingModule(null);
    }
  };

  // --- Safe Local Evidence Upload (validates MIME type & size) ---
  const handleRequestEvidenceUpload = useCallback(
    (file: File, category: string, onSuccessUrl: (url: string) => void) => {
      if (!isAllowedEvidenceMime(file.type)) {
        pushToast('error', 'Format file tidak didukung', 'Gunakan JPG, PNG, WEBP, atau PDF.');
        return;
      }
      const maxInlineBytes = 500 * 1024;
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      setConfirmRequest({
        title: 'Lampirkan File Bukti?',
        description:
          file.size <= maxInlineBytes && file.type.startsWith('image/')
            ? 'Foto bukti akan disimpan pada data laporan ini.'
            : 'File dicatat sebagai referensi nama file (gunakan URL https:// untuk file besar/PDF).',
        details: [`Nama File: ${file.name} (${sizeKb} KB)`, `Kategori: ${category}`],
        confirmLabel: 'Lampirkan',
        onConfirm: async () => {
          setIsUploadingEvidence(true);
          try {
            if (file.size <= maxInlineBytes && file.type.startsWith('image/')) {
              const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Gagal membaca file.'));
                reader.readAsDataURL(file);
              });
              onSuccessUrl(dataUrl);
            } else {
              onSuccessUrl(`lampiran://${category}/${file.name}`);
            }
            pushToast('success', 'Bukti dilampirkan', file.name);
          } catch {
            pushToast('error', 'Gagal membaca file bukti');
          } finally {
            setIsUploadingEvidence(false);
          }
        },
      });
    },
    [pushToast]
  );

  // --- Confirmed Data Mutations (Persist to localStorage + Server Atomically) ---

  const handleClearAllData = () => {
    setConfirmRequest({
      title: 'Kosongkan Semua Data Operasional?',
      description:
        'Seluruh data armada, supir, perbaikan, inspeksi, evaluasi, dan kecelakaan akan dikosongkan agar Anda bisa mulai input dari nol. Akun pengguna tetap aman.',
      confirmLabel: 'Kosongkan Data',
      tone: 'danger',
      onConfirm: async () => {
        const cleared = clearLocalPortalData(userActor);
        await applyUpdate(cleared);
        pushToast('success', 'Data dikosongkan', 'Portal siap untuk input baru atau impor Excel.');
      },
    });
  };

  const handleResetStarterData = () => {
    setConfirmRequest({
      title: 'Isi Data Contoh (Simulasi)?',
      description:
        'Mengisi data contoh (20 armada, 28 supir, dan 3 perbaikan) untuk uji coba. Akun pengguna tetap aman.',
      confirmLabel: 'Isi Data Contoh',
      tone: 'danger',
      onConfirm: async () => {
        const fresh = buildSeededPortalData(userActor);
        await applyUpdate(fresh);
        pushToast('success', 'Data contoh dimuat', '20 armada & 28 supir contoh tersimpan.');
      },
    });
  };

  const handleInitializeDatabase = (includeSeed: boolean) => {
    setConfirmRequest({
      title: includeSeed ? 'Isi Data Awal Armada & Supir?' : 'Siapkan Database Portal?',
      description: includeSeed
        ? 'Mengisi data contoh 20 armada & 28 supir agar modul bisa langsung dicoba.'
        : 'Memastikan seluruh struktur modul siap digunakan tanpa menambah data contoh.',
      confirmLabel: 'Proses',
      onConfirm: async () => {
        const next = initializeLocalDatabase(effectiveData, userActor, includeSeed);
        await applyUpdate(next);
        pushToast('success', 'Database siap', 'Semua modul berhasil diperbarui dan tersimpan.');
      },
    });
  };

  const handleAddPerbaikan = (payload: {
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
  }) => {
    const total = payload.biayaSparepart + payload.biayaJasa;
    setConfirmRequest({
      title: `Simpan Perbaikan ${payload.noBody}?`,
      description: 'Data perbaikan baru akan disimpan otomatis dan tidak hilang saat refresh.',
      details: [
        `Unit: ${payload.noBody} · ${payload.kmKendaraan.toLocaleString('id-ID')} km`,
        `Bengkel: ${payload.namaBengkel} · Total: ${formatRupiah(total)}`,
        `Status: ${payload.status}`,
      ],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const res = addLocalPerbaikan(effectiveData, userActor, payload);
        await applyUpdate(res.data);
        pushToast('success', 'Perbaikan tersimpan', `${res.idPerbaikan} · ${payload.noBody}`);
      },
    });
  };

  const handleCompletePerbaikan = (repair: RepairRecord) => {
    setConfirmRequest({
      title: `Selesaikan Perbaikan ${repair.noBody}?`,
      description: `Status perbaikan ${repair.idPerbaikan} diubah ke SELESAI dan unit kembali AKTIF.`,
      confirmLabel: 'Selesaikan',
      onConfirm: async () => {
        const next = completeLocalPerbaikan(effectiveData, userActor, repair);
        await applyUpdate(next);
        pushToast('success', 'Perbaikan selesai', `Unit ${repair.noBody} kembali AKTIF.`);
      },
    });
  };

  const handleAddKendaraan = (payload: {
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
  }) => {
    setConfirmRequest({
      title: `Tambah Armada ${payload.noBody.toUpperCase()}?`,
      description: 'Unit baru akan ditambahkan dan tersimpan otomatis di Master Armada.',
      details: [
        `${payload.noBody.toUpperCase()} · ${payload.noPolisi.toUpperCase()}`,
        `${payload.merk} ${payload.tipe} (${payload.tahun})`,
      ],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalKendaraan(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Armada ditambahkan', payload.noBody.toUpperCase());
      },
    });
  };

  const handleUpdateKendaraan = (
    vehicle: VehicleRecord,
    payload: {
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
  ) => {
    setConfirmRequest({
      title: `Simpan Perubahan ${vehicle.noBody}?`,
      description: `Perubahan data armada ${vehicle.idKendaraan} akan disimpan permanen.`,
      details: [
        `${payload.noBody.toUpperCase()} · ${payload.noPolisi.toUpperCase()}`,
        `${payload.merk} ${payload.tipe} (${payload.tahun})`,
      ],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = updateLocalKendaraan(effectiveData, userActor, vehicle.idKendaraan, payload);
        await applyUpdate(next);
        pushToast('success', 'Armada diperbarui', payload.noBody.toUpperCase());
      },
    });
  };

  const handleDeleteKendaraan = (vehicle: VehicleRecord) => {
    setConfirmRequest({
      title: `Hapus Armada ${vehicle.noBody}?`,
      description: `Unit ${vehicle.noBody} (${vehicle.noPolisi}) akan dihapus dari Master Armada.`,
      details: [`ID: ${vehicle.idKendaraan}`, `${vehicle.merk} ${vehicle.tipe} (${vehicle.tahun})`],
      confirmLabel: 'Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const next = deleteLocalKendaraan(effectiveData, userActor, vehicle);
        await applyUpdate(next);
        pushToast('success', 'Armada dihapus', vehicle.noBody);
      },
    });
  };

  const handleToggleVehicleStatus = (vehicle: VehicleRecord, newStatus: 'AKTIF' | 'PERBAIKAN') => {
    setConfirmRequest({
      title: `Ubah Status ${vehicle.noBody} ke ${newStatus}?`,
      description: `Perubahan status: ${vehicle.statusKendaraan} → ${newStatus}.`,
      confirmLabel: `Set ${newStatus}`,
      onConfirm: async () => {
        const next = updateLocalVehicleStatus(effectiveData, userActor, vehicle, newStatus);
        await applyUpdate(next);
        pushToast('success', 'Status diperbarui', `${vehicle.noBody} · ${newStatus}`);
      },
    });
  };

  const handleAddSupir = (payload: {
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
  }) => {
    setConfirmRequest({
      title: `Tambah Supir ${payload.namaSupir}?`,
      description: 'Pengemudi baru akan ditambahkan dan tersimpan otomatis di Master Supir.',
      details: [`${payload.namaSupir} · ${payload.noHp}`, `SIM ${payload.jenisSim}: ${payload.noSim}`],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalSupir(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Supir ditambahkan', payload.namaSupir);
      },
    });
  };

  const handleUpdateSupir = (
    driver: DriverRecord,
    payload: {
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
  ) => {
    setConfirmRequest({
      title: `Simpan Perubahan ${driver.namaSupir}?`,
      description: `Perubahan data supir ${driver.idSupir} akan disimpan permanen.`,
      details: [`${payload.namaSupir} · ${payload.noHp}`, `SIM ${payload.jenisSim}: ${payload.noSim}`],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = updateLocalSupir(effectiveData, userActor, driver.idSupir, payload);
        await applyUpdate(next);
        pushToast('success', 'Supir diperbarui', payload.namaSupir);
      },
    });
  };

  const handleDeleteSupir = (driver: DriverRecord) => {
    setConfirmRequest({
      title: `Hapus Supir ${driver.namaSupir}?`,
      description: `Data pengemudi ${driver.namaSupir} (${driver.idSupir}) akan dihapus dari Master Supir.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
      onConfirm: async () => {
        const next = deleteLocalSupir(effectiveData, userActor, driver);
        await applyUpdate(next);
        pushToast('success', 'Supir dihapus', driver.namaSupir);
      },
    });
  };

  const handleToggleSupirStatus = (driver: DriverRecord, newStatus: 'AKTIF' | 'NONAKTIF') => {
    setConfirmRequest({
      title: `Ubah Status ${driver.namaSupir} ke ${newStatus}?`,
      description: `Perubahan status: ${driver.statusSupir} → ${newStatus}.`,
      confirmLabel: `Set ${newStatus}`,
      onConfirm: async () => {
        const next = updateLocalSupirStatus(effectiveData, userActor, driver, newStatus);
        await applyUpdate(next);
        pushToast('success', 'Status supir diperbarui', `${driver.namaSupir} · ${newStatus}`);
      },
    });
  };

  const handleAddInspeksiMobil = (payload: {
    tanggal: string;
    mingguKe: string;
    noBody: string;
    kmKendaraan: number;
    aspek: ('BAIK' | 'PERLU PERBAIKAN')[];
    petugas: string;
    keterangan: string;
  }) => {
    const hasIssue = payload.aspek.some((a) => a === 'PERLU PERBAIKAN');
    setConfirmRequest({
      title: `Simpan Inspeksi ${payload.noBody}?`,
      description: `Hasil: ${hasIssue ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL'}.`,
      details: [
        `${payload.noBody} · ${payload.mingguKe}`,
        `KM: ${payload.kmKendaraan.toLocaleString('id-ID')}`,
      ],
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalInspeksiMobil(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Inspeksi mobil tersimpan', `${payload.noBody} · Surat Jalan terbit`);
        const latestRec = next.inspeksiMobil[next.inspeksiMobil.length - 1];
        if (latestRec) {
          const veh = next.kendaraan.find((v) => v.noBody.toUpperCase() === latestRec.noBody.toUpperCase());
          setActiveSuratJalan(createSuratJalanFromVehicleInspection(latestRec, veh));
        }
      },
    });
  };

  const handleAddInspeksiPengemudi = (payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    petugas: string;
    keterangan: string;
  }) => {
    const skor = payload.parameter.filter((p) => p === 'YA').length;
    const statusKelaikan =
      skor === 18 ? 'SIAP OPERASIONAL' : skor >= 15 ? 'CATATAN RINGAN' : 'PERLU PEMERIKSAAN';
    setConfirmRequest({
      title: `Simpan Inspeksi ${payload.namaSupir}?`,
      description: `Skor ${skor}/18 · ${statusKelaikan}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalInspeksiPengemudi(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Inspeksi pengemudi tersimpan', `${payload.namaSupir} (${skor}/18) · Surat Jalan terbit`);
        const latestRec = next.inspeksiPengemudi[next.inspeksiPengemudi.length - 1];
        if (latestRec) {
          const drv = next.supir.find((d) => d.idSupir === latestRec.idSupir);
          setActiveSuratJalan(createSuratJalanFromDriverInspection(latestRec, drv));
        }
      },
    });
  };

  const handleAddEvaluasiPengemudi = (payload: {
    tanggal: string;
    idSupir: string;
    namaSupir: string;
    parameter: ('YA' | 'TIDAK')[];
    evaluator: string;
    keterangan: string;
  }) => {
    const skor = payload.parameter.filter((p) => p === 'YA').length;
    const persen = Math.round((skor / 31) * 100);
    const kategori = persen >= 90 ? 'SANGAT BAIK' : persen >= 75 ? 'BAIK' : 'PERLU PEMBINAAN';
    setConfirmRequest({
      title: `Simpan Evaluasi ${payload.namaSupir}?`,
      description: `Skor ${skor}/31 (${persen}%) · ${kategori}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalEvaluasiPengemudi(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Evaluasi tersimpan', `${payload.namaSupir} (${persen}%)`);
      },
    });
  };

  const handleAddKecelakaan = (payload: {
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
  }) => {
    setConfirmRequest({
      title: `Simpan Laporan Kecelakaan ${payload.noBody}?`,
      description: `${payload.lokasiKejadian} · Estimasi ${formatRupiah(payload.estimasiBiaya)}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalKecelakaan(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Laporan kecelakaan tersimpan', payload.noBody);
      },
    });
  };

  const handleAddInvestigasi = (payload: {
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
  }) => {
    setConfirmRequest({
      title: `Simpan Investigasi ${payload.idKecelakaan}?`,
      description: `Faktor penyebab: ${payload.faktorPenyebab}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalInvestigasi(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Investigasi tersimpan', payload.idKecelakaan);
      },
    });
  };

  const handleAddTanggungJawab = (payload: {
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
  }) => {
    setConfirmRequest({
      title: `Simpan Tanggung Jawab ${payload.idKecelakaan}?`,
      description: `${payload.pihakBertanggungJawab} (${payload.persentaseTanggungJawab}%) · ${formatRupiah(payload.nilaiTanggungJawab)}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const next = addLocalTanggungJawab(effectiveData, userActor, payload);
        await applyUpdate(next);
        pushToast('success', 'Tanggung jawab tersimpan', payload.idKecelakaan);
      },
    });
  };

  const handleAddPembayaran = (payload: {
    idTanggungJawab: string;
    tanggalPembayaran: string;
    jumlahPembayaran: number;
    metodePembayaran: string;
    buktiPembayaran: string;
    penerimaPembayaran: string;
    keterangan: string;
  }) => {
    setConfirmRequest({
      title: `Simpan Pembayaran ${payload.idTanggungJawab}?`,
      description: `${formatRupiah(payload.jumlahPembayaran)} via ${payload.metodePembayaran}.`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        const res = addLocalPembayaran(effectiveData, userActor, payload);
        await applyUpdate(res.data);
        pushToast(
          'success',
          'Pembayaran tercatat',
          `${res.idPembayaran} · Sisa ${formatRupiah(res.sisaTanggungan)}`
        );
      },
    });
  };

  const handleSaveUserAccess = (entry: {
    rowIndex?: number;
    previousEmail?: string;
    email: string;
    nama: string;
    password?: string;
    role: RoleName;
    allowedTabs: PortalTabId[];
    status: 'AKTIF' | 'NONAKTIF';
  }) => {
    setConfirmRequest({
      title: `${entry.rowIndex ? 'Perbarui' : 'Tambah'} Akun ${entry.nama}?`,
      description: `${entry.email} · ${ROLE_PRESETS[entry.role].label} (${entry.status}).`,
      confirmLabel: 'Simpan',
      onConfirm: async () => {
        try {
          await upsertLocalAccount({
            email: entry.email,
            previousEmail: entry.previousEmail,
            nama: entry.nama,
            password: entry.password,
            role: entry.role,
            allowedTabs: entry.allowedTabs,
            status: entry.status,
          });
          await syncAccountsEverywhere();
          pushToast('success', 'Akun tersimpan', `${entry.email} siap digunakan login.`);
        } catch (err) {
          pushToast('error', 'Gagal menyimpan akun', err instanceof Error ? err.message : undefined);
        }
      },
    });
  };

  const handleProvisionTeamPackFromAdmin = (input: { password: string; roles: RoleName[] }) => {
    const roleLabels = input.roles.map((r) => ROLE_PRESETS[r]?.label || r).join(', ');
    setConfirmRequest({
      title: `Buat ${input.roles.length} Akun Jabatan Sekaligus?`,
      description:
        'Akun baru akan memakai kata sandi awal yang baru Anda tentukan. Akun yang sudah ada tidak akan ditimpa.',
      details: [`Jabatan: ${roleLabels}`],
      confirmLabel: `Buat ${input.roles.length} Akun`,
      onConfirm: async () => {
        try {
          const result = await provisionTeamAccountPack({
            password: input.password,
            roles: input.roles,
            autoSignInSuperAdmin: false,
          });
          await syncAccountsEverywhere();
          setProvisionedSummary({
            accounts: result.created.map((acc) => ({
              email: acc.email,
              nama: acc.nama,
              role: acc.role,
              menuCount: acc.allowedTabs.length,
            })),
            skippedCount: result.skipped.length,
          });
          pushToast(
            'success',
            `${result.created.length} akun tim ditambahkan`,
            'Tersimpan permanen dan siap digunakan login oleh staf.'
          );
        } catch (err) {
          pushToast(
            'error',
            'Gagal membuat paket akun',
            err instanceof Error ? err.message : undefined
          );
        }
      },
    });
  };

  const handleDeleteUserAccess = (targetEmail: string) => {
    setConfirmRequest({
      title: `Hapus Akun ${targetEmail}?`,
      description: 'Pengguna ini tidak akan bisa masuk lagi ke portal.',
      confirmLabel: 'Hapus',
      tone: 'danger',
      onConfirm: async () => {
        try {
          deleteLocalAccount(targetEmail, userActor.email);
          await syncAccountsEverywhere();
          pushToast('success', 'Akun dihapus', targetEmail);
        } catch (err) {
          pushToast('error', 'Gagal menghapus akun', err instanceof Error ? err.message : undefined);
        }
      },
    });
  };

  const handleRestoreBackup = (
    tabsPayload: Record<string, (string | number)[][]>,
    filename: string
  ) => {
    const tabCount = Object.keys(tabsPayload).length;
    setConfirmRequest({
      title: 'Impor / Pulihkan Data ke Database?',
      description: `Menimpa data dari "${filename}" (${tabCount} tab) ke database portal dan menyimpannya permanen.`,
      confirmLabel: 'Impor & Pulihkan',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const res = restoreLocalBackup(effectiveData, userActor, tabsPayload);
          await applyUpdate(res.data);
          pushToast('success', 'Impor selesai & tersimpan', `${tabCount} tab berhasil diproses.`);
        } catch (err) {
          pushToast('error', 'Gagal mengimpor data', err instanceof Error ? err.message : undefined);
        }
      },
    });
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#EBF2FC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="h-10 w-10 border-[3px] border-[#0B5ED7] border-t-[#F96B27] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-[#0B1E45]">Memuat Portal KPM Trans...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutScreen
        canRegisterSuperAdmin={canRegisterSuperAdmin}
        missingTeamRoles={missingTeamRoles}
        onSignIn={handleSignIn}
        onRegister={handleRegisterAccount}
        onProvisionTeamPack={handleProvisionTeamPackFromSignedOut}
        isSubmitting={isSubmittingAuth}
        notice={authNotice}
      />
    );
  }

  const activeTabInfo = ALL_PORTAL_TABS.find((t) => t.id === activeTab);
  const activeModuleRowCount = activeModuleExport
    ? getModuleRowCount(
        activeModuleExport.useFullData ? effectiveData : scopedData,
        activeModuleExport.key
      )
    : 0;

  return (
    <div className="min-h-screen bg-[#EBF2FC] text-[#0B1E45] flex flex-col">
      {/* Top Greeting & Account Status Header */}
      <header className="lg:sticky lg:top-0 z-30 bg-[#EBF2FC]/95 lg:backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            className="flex items-center gap-3 min-w-0 text-left group rounded-2xl pr-2 py-1 hover:bg-white/60 transition-colors"
          >
            <div className="relative shrink-0">
              <div className="h-11 w-11 rounded-full bg-gradient-to-br from-[#0B5ED7] to-[#003B99] text-white flex items-center justify-center text-sm font-extrabold border-2 border-white shadow-sm">
                {userActor.initials || 'KP'}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#EBF2FC] ${
                  accountProfile.status === 'AKTIF' ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 truncate">
                <span className="truncate">{userActor.name}</span>
                <span className="text-slate-400">·</span>
                <span className="text-[#0B5ED7] font-bold shrink-0">
                  {accountProfile.roleLabel}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0B1E45] truncate">
                {activeTab === 'dashboard'
                  ? 'Portal Maintenance KPM'
                  : activeTabInfo?.label || 'Portal Maintenance KPM'}
              </h1>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                {isSavingServer
                  ? 'Menyimpan perubahan...'
                  : `Tersimpan otomatis · ${effectiveData.lastSyncedAt || 'Siap'}`}
              </p>
            </div>
          </button>

          {/* Right Quick Export & Account Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => void handleQuickExportExcel()}
              disabled={isExportingExcel}
              title="Unduh Semua Data Excel (.XLSX)"
              aria-label="Unduh Excel"
              className="group h-11 w-11 sm:w-auto sm:px-3.5 rounded-full bg-white hover:bg-emerald-600 text-[#0B1E45] hover:text-white shadow-sm inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 group-hover:text-white transition-colors" />
              <span className="hidden sm:inline">
                {isExportingExcel ? 'Menyiapkan...' : 'Excel (.xlsx)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickExportPdf()}
              disabled={isExportingPdf}
              title="Unduh Laporan Lengkap PDF (.PDF)"
              aria-label="Unduh PDF"
              className="group h-11 w-11 sm:w-auto sm:px-3.5 rounded-full bg-white hover:bg-rose-600 text-[#0B1E45] hover:text-white shadow-sm inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileText className="h-4 w-4 text-rose-600 group-hover:text-white transition-colors" />
              <span className="hidden sm:inline">
                {isExportingPdf ? 'Menyiapkan...' : 'PDF (.pdf)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsAccountOpen(true)}
              title="Status Akun & Keluar"
              aria-label="Status Akun"
              className="h-11 w-11 rounded-full bg-[#0B5ED7] hover:bg-[#003B99] text-white shadow-sm inline-flex items-center justify-center transition-all active:scale-95 shrink-0"
            >
              <BadgeCheck className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Desktop Always-Visible Pill Tab Strip */}
        <nav
          aria-label="Navigasi Portal Maintenance KPM Trans"
          className="hidden lg:block border-b border-[#0B5ED7]/10"
        >
          <div className="max-w-7xl mx-auto px-6 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#0B5ED7] text-white shadow-md shadow-[#0B5ED7]/25'
                      : 'bg-white text-slate-700 hover:bg-white/90 hover:text-[#0B5ED7]'
                  }`}
                >
                  {TAB_ICONS[tab.id]}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Mobile Quick Horizontal Pill Scroll Strip */}
        <nav
          aria-label="Menu Cepat Mobile"
          className="lg:hidden px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {visibleTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0B5ED7] text-white shadow-sm shadow-[#0B5ED7]/25'
                    : 'bg-white text-slate-700'
                }`}
              >
                {TAB_ICONS[tab.id]}
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 px-4 sm:px-6 pt-2 pb-28 lg:pb-10 max-w-7xl w-full mx-auto">
        {/* Per-Module One-Click Download Bar (Excel + PDF) */}
        {activeModuleExport && (
          <div className="mb-4 rounded-2xl bg-white px-4 py-3 shadow-sm border border-[#0B5ED7]/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 rounded-xl bg-[#EBF2FC] text-[#0B5ED7] flex items-center justify-center shrink-0">
                <Download className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0B1E45] truncate">
                  Unduh Laporan {activeModuleExport.label}
                </p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {activeModuleRowCount} baris data siap ekspor satuan
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleExportActiveModule('excel')}
                disabled={isExportingModule !== null}
                className="min-h-[38px] px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-60"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>{isExportingModule === 'excel' ? 'Menyiapkan...' : 'Excel (.xlsx)'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportActiveModule('pdf')}
                disabled={isExportingModule !== null}
                className="min-h-[38px] px-3.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-60"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{isExportingModule === 'pdf' ? 'Menyiapkan...' : 'PDF (.pdf)'}</span>
              </button>
            </div>
          </div>
        )}

        <div key={activeTab} className="animate-kpm-enter">
          {activeTab === 'dashboard' && (
            <DashboardView
              data={scopedData}
              userName={userActor.name}
              roleKey={accountProfile.roleKey}
              canSeeFinance={accountProfile.canSeeFinance}
              isScopedToPersonal={!accountProfile.isManagementScope}
              canFilterByAccount={accountProfile.isManagementScope}
              accounts={effectiveData.hakAkses}
              selectedAccountFilter={selectedAccountFilter}
              onChangeAccountFilter={setSelectedAccountFilter}
              accountContributions={accountContributions}
              onNavigate={handleSelectTab}
              onInitializeDatabase={handleInitializeDatabase}
              onOpenAllMenus={() => setIsAllMenusOpen(true)}
            />
          )}
          {activeTab === 'perbaikan' && (
            <PerbaikanView
              data={scopedData}
              onAddPerbaikan={handleAddPerbaikan}
              onCompletePerbaikan={handleCompletePerbaikan}
              onUploadEvidence={handleRequestEvidenceUpload}
              isUploadingDrive={isUploadingEvidence}
            />
          )}
          {activeTab === 'inspeksi_mobil' && (
            <InspeksiMobilView
              data={scopedData}
              defaultOfficer={userActor.name}
              initialNoBody={initialQrUnit}
              onSubmitInspeksi={handleAddInspeksiMobil}
            />
          )}
          {activeTab === 'inspeksi_pengemudi' && (
            <InspeksiPengemudiView
              data={scopedData}
              defaultOfficer={userActor.name}
              onSubmitInspeksi={handleAddInspeksiPengemudi}
            />
          )}
          {activeTab === 'evaluasi_pengemudi' && (
            <EvaluasiPengemudiView
              data={scopedData}
              defaultEvaluator={userActor.name}
              onSubmitEvaluasi={handleAddEvaluasiPengemudi}
            />
          )}
          {activeTab === 'master_armada' && (
            <MasterArmadaView
              data={effectiveData}
              canManage={accountProfile.canManageArmada}
              canDelete={accountProfile.canDeleteArmada}
              canSeeFinance={accountProfile.canSeeFinance}
              onAddKendaraan={handleAddKendaraan}
              onUpdateKendaraan={handleUpdateKendaraan}
              onDeleteKendaraan={handleDeleteKendaraan}
              onToggleStatus={handleToggleVehicleStatus}
            />
          )}
          {activeTab === 'master_supir' && (
            <MasterSupirView
              data={effectiveData}
              canManage={accountProfile.canManageSupir}
              canDelete={accountProfile.canDeleteSupir}
              initialDriverId={initialQrSupir}
              onAddSupir={handleAddSupir}
              onUpdateSupir={handleUpdateSupir}
              onDeleteSupir={handleDeleteSupir}
              onToggleStatus={handleToggleSupirStatus}
            />
          )}
          {activeTab === 'kecelakaan' && (
            <KecelakaanView
              data={scopedData}
              defaultOfficer={userActor.name}
              onAddKecelakaan={handleAddKecelakaan}
              onAddInvestigasi={handleAddInvestigasi}
              onAddTanggungJawab={handleAddTanggungJawab}
              onAddPembayaran={handleAddPembayaran}
              onUploadEvidence={handleRequestEvidenceUpload}
              isUploadingDrive={isUploadingEvidence}
            />
          )}
          {activeTab === 'log_aktivitas' && <LogAktivitasView data={scopedData} />}
          {activeTab === 'hak_akses' && (
            <HakAksesView
              data={effectiveData}
              currentUserEmail={userActor.email}
              activeSimulatedRole={activeSimulatedRole}
              onChangeSimulatedRole={(nextRole) => {
                setActiveSimulatedRole(nextRole);
                setSelectedAccountFilter('ALL');
              }}
              onSaveUserAccess={handleSaveUserAccess}
              onProvisionTeamPack={handleProvisionTeamPackFromAdmin}
              onDeleteUserAccess={handleDeleteUserAccess}
            />
          )}
          {activeTab === 'backup_sync' && (
            <BackupSyncView
              data={effectiveData}
              onClearAllData={handleClearAllData}
              onLoadStarterData={handleResetStarterData}
              onRestoreBackup={handleRestoreBackup}
              onNotify={pushToast}
            />
          )}
        </div>
      </main>

      {/* Mobile Floating Deep Navy Bottom Dock */}
      <nav
        aria-label="Dock Navigasi Mobile"
        className="lg:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40"
      >
        <div className="flex items-center gap-1.5 rounded-full bg-[#082357] px-2.5 py-2 shadow-2xl shadow-[#082357]/40 border border-white/15">
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            aria-label="Dashboard"
            className={`h-11 w-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
              activeTab === 'dashboard'
                ? 'bg-white/15 text-[#F96B27]'
                : 'text-blue-100/75 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
          </button>

          {allowedTabs.includes('perbaikan') ? (
            <button
              type="button"
              onClick={() => handleSelectTab('perbaikan')}
              aria-label="Perbaikan"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                activeTab === 'perbaikan'
                  ? 'bg-white/15 text-[#F96B27]'
                  : 'text-blue-100/75 hover:text-white'
              }`}
            >
              <Wrench className="h-5 w-5" />
            </button>
          ) : allowedTabs.includes('master_armada') ? (
            <button
              type="button"
              onClick={() => handleSelectTab('master_armada')}
              aria-label="Master Armada"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                activeTab === 'master_armada'
                  ? 'bg-white/15 text-[#F96B27]'
                  : 'text-blue-100/75 hover:text-white'
              }`}
            >
              <Truck className="h-5 w-5" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setIsAllMenusOpen(true)}
            aria-label="Buka Semua Menu"
            className="h-12 w-12 mx-1 rounded-full bg-[#F96B27] hover:bg-[#E25818] text-white flex items-center justify-center shadow-lg shadow-[#F96B27]/40 transition-transform active:scale-90"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>

          {allowedTabs.includes('inspeksi_mobil') ? (
            <button
              type="button"
              onClick={() => handleSelectTab('inspeksi_mobil')}
              aria-label="Inspeksi"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                activeTab === 'inspeksi_mobil' || activeTab === 'inspeksi_pengemudi'
                  ? 'bg-white/15 text-[#F96B27]'
                  : 'text-blue-100/75 hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-5 w-5" />
            </button>
          ) : allowedTabs.includes('master_supir') ? (
            <button
              type="button"
              onClick={() => handleSelectTab('master_supir')}
              aria-label="Master Supir"
              className={`h-11 w-11 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                activeTab === 'master_supir'
                  ? 'bg-white/15 text-[#F96B27]'
                  : 'text-blue-100/75 hover:text-white'
              }`}
            >
              <Users className="h-5 w-5" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            aria-label="Status Akun"
            className="h-11 w-11 rounded-full flex items-center justify-center text-blue-100/75 hover:text-white transition-all active:scale-90"
          >
            <BadgeCheck className="h-5 w-5" />
          </button>
        </div>
      </nav>

      {/* Account & Status Modal Sheet */}
      {isAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop">
          <div
            className="w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl animate-kpm-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Status Akun"
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-extrabold text-[#0B1E45]">Akun &amp; Status</h2>
              <button
                type="button"
                onClick={() => setIsAccountOpen(false)}
                className="inline-flex items-center gap-1 min-h-[36px] px-3.5 rounded-full bg-[#EBF2FC] text-[#003B99] text-xs font-bold hover:bg-[#dce8fa]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="rounded-3xl bg-gradient-to-br from-[#003B99] to-[#0B5ED7] text-white p-5 flex items-center gap-4 shadow-md">
              <div className="h-14 w-14 rounded-full bg-white/20 text-white flex items-center justify-center text-lg font-extrabold shrink-0">
                {userActor.initials}
              </div>
              <div className="min-w-0">
                <p className="text-base font-extrabold truncate">{userActor.name}</p>
                <p className="text-xs text-blue-100 truncate">{userActor.email}</p>
                <div className="mt-2 flex items-center gap-2 text-xs font-bold">
                  <span className="text-[#F96B27]">{accountProfile.roleLabel}</span>
                  <span className="text-white/40">·</span>
                  <span className="text-emerald-300">Akun {accountProfile.status}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="rounded-2xl bg-[#F3F7FD] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Database className="h-4 w-4 text-[#0B5ED7] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B1E45]">Penyimpanan Data &amp; Akun</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Tersimpan otomatis di perangkat &amp; server · aman saat refresh
                    </p>
                  </div>
                </div>
                <StatusText status="AKTIF" />
              </div>

              <div className="rounded-2xl bg-[#F3F7FD] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <HardDrive className="h-4 w-4 text-[#F96B27] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B1E45]">
                      Akses Peran: {accountProfile.roleLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {visibleTabs.length} modul ·{' '}
                      {accountProfile.isManagementScope
                        ? 'Dasbor Pusat (Semua Akun)'
                        : 'Data Sendiri (Masuk ke Dasbor Pusat)'}
                    </p>
                  </div>
                </div>
                <StatusText status={accountProfile.status} />
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <PWAInstallButton variant="account" />

              {allowedTabs.includes('hak_akses') && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('hak_akses')}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] text-xs font-bold flex items-center justify-between transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#0B5ED7]" />
                    <span>Kelola Akun Staf &amp; Hak Akses</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              )}

              {allowedTabs.includes('backup_sync') && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('backup_sync')}
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45] text-xs font-bold flex items-center justify-between transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <DatabaseBackup className="h-4 w-4 text-[#F96B27]" />
                    <span>Ekspor Excel, PDF &amp; Backup</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar / Ganti Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Up All-11-Modules Bottom Sheet */}
      {isAllMenusOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#082357]/55 backdrop-blur-xs p-0 sm:p-4 animate-kpm-backdrop">
          <div
            className="w-full sm:max-w-lg rounded-t-[32px] sm:rounded-[32px] bg-white p-6 pb-8 shadow-2xl max-h-[85vh] overflow-y-auto animate-kpm-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Semua Menu Portal Maintenance KPM Trans"
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#EBF2FC] sm:hidden" />
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-extrabold text-[#0B1E45]">Semua Menu</h2>
                <p className="text-xs text-slate-500 mt-0.5">{visibleTabs.length} modul aktif</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAllMenusOpen(false)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#EBF2FC] hover:bg-[#dce8fa] text-[#003B99] text-xs font-bold"
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {visibleTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTab(tab.id)}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all active:scale-[0.97] min-h-[58px] ${
                      isActive
                        ? 'bg-[#0B5ED7] text-white shadow-md shadow-[#0B5ED7]/25'
                        : 'bg-[#F3F7FD] hover:bg-[#EBF2FC] text-[#0B1E45]'
                    }`}
                  >
                    <span
                      className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-white/20 text-white' : 'bg-white text-[#0B5ED7]'
                      }`}
                    >
                      {TAB_ICONS[tab.id]}
                    </span>
                    <span className="text-xs font-bold leading-snug">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <TeamPackSummaryModal
        accounts={provisionedSummary?.accounts ?? []}
        skippedCount={provisionedSummary?.skippedCount ?? 0}
        onClose={() => setProvisionedSummary(null)}
      />
      <ConfirmModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
      {activeSuratJalan && (
        <SuratJalanModal
          suratJalan={activeSuratJalan}
          onClose={() => setActiveSuratJalan(null)}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />
    </div>
  );
}
