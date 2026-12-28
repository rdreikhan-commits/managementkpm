import type { PortalData } from '../types/portal';
import type { StoredUserAccount } from './auth';

export interface ServerBootstrapResponse {
  ok: boolean;
  portalData: PortalData | null;
  accounts: StoredUserAccount[];
  updatedAt: string | null;
}

/**
 * Mengecek apakah PortalData memiliki data operasional nyata (bukan state kosong awal).
 */
export function hasMeaningfulPortalData(data: PortalData | null | undefined): boolean {
  if (!data) return false;
  return (
    data.kendaraan.length > 0 ||
    data.supir.length > 0 ||
    data.perbaikan.length > 0 ||
    data.kecelakaan.length > 0 ||
    data.investigasi.length > 0 ||
    data.tanggungJawab.length > 0 ||
    data.pembayaran.length > 0 ||
    data.inspeksiMobil.length > 0 ||
    data.inspeksiPengemudi.length > 0 ||
    data.evaluasiPengemudi.length > 0
  );
}

const LOCAL_PORTAL_UPDATED_AT_KEY = 'kpm_portal_local_updated_at_v1';

export function getLocalPortalUpdatedAt(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(LOCAL_PORTAL_UPDATED_AT_KEY);
    }
  } catch {
    // ignore
  }
  return null;
}

export function setLocalPortalUpdatedAt(isoTimestamp: string = new Date().toISOString()): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCAL_PORTAL_UPDATED_AT_KEY, isoTimestamp);
    }
  } catch {
    // ignore
  }
}

export function chooseBestPortalSnapshot(params: {
  localData: PortalData;
  localUpdatedAt: string | null;
  serverData: PortalData | null;
  serverUpdatedAt: string | null;
}): {
  chosen: PortalData;
  source: 'local' | 'server';
  shouldPushToServer: boolean;
  shouldSaveToLocal: boolean;
} {
  const { localData, localUpdatedAt, serverData, serverUpdatedAt } = params;
  const localHasData = hasMeaningfulPortalData(localData);
  const serverHasData = hasMeaningfulPortalData(serverData);
  const localTime = localUpdatedAt ? Date.parse(localUpdatedAt) || 0 : 0;
  const serverTime = serverUpdatedAt ? Date.parse(serverUpdatedAt) || 0 : 0;

  if (!serverData) {
    return {
      chosen: localData,
      source: 'local',
      shouldPushToServer: localHasData || Boolean(localUpdatedAt),
      shouldSaveToLocal: false,
    };
  }

  if (serverTime > localTime) {
    return {
      chosen: serverData,
      source: 'server',
      shouldPushToServer: false,
      shouldSaveToLocal: true,
    };
  }

  if (localTime > serverTime) {
    return {
      chosen: localData,
      source: 'local',
      shouldPushToServer: true,
      shouldSaveToLocal: false,
    };
  }

  // Timestamps equal or missing: prefer whichever side actually has records
  if (serverHasData && !localHasData) {
    return {
      chosen: serverData,
      source: 'server',
      shouldPushToServer: false,
      shouldSaveToLocal: true,
    };
  }

  if (localHasData && !serverHasData) {
    return {
      chosen: localData,
      source: 'local',
      shouldPushToServer: true,
      shouldSaveToLocal: false,
    };
  }

  return {
    chosen: serverData,
    source: 'server',
    shouldPushToServer: false,
    shouldSaveToLocal: false,
  };
}

/**
 * Menggabungkan daftar akun lokal dan server berdasarkan email (memilih versi updatedAt terbaru).
 */
export function mergePersistedAccounts(
  localAccounts: StoredUserAccount[],
  serverAccounts: StoredUserAccount[]
): StoredUserAccount[] {
  const byEmail = new Map<string, StoredUserAccount>();

  for (const acc of serverAccounts) {
    if (!acc?.email) continue;
    byEmail.set(acc.email.trim().toLowerCase(), acc);
  }

  for (const acc of localAccounts) {
    if (!acc?.email) continue;
    const key = acc.email.trim().toLowerCase();
    const existing = byEmail.get(key);
    if (!existing) {
      byEmail.set(key, acc);
      continue;
    }
    const localTime = Date.parse(acc.updatedAt || acc.createdAt || '') || 0;
    const serverTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
    if (localTime >= serverTime) {
      byEmail.set(key, acc);
    }
  }

  return Array.from(byEmail.values());
}

/**
 * Memuat data & akun tersimpan dari server Express saat aplikasi dibuka atau di-refresh.
 */
export async function fetchPersistedBootstrap(
  fetchFn: typeof fetch = fetch
): Promise<ServerBootstrapResponse | null> {
  try {
    const res = await fetchFn(`/api/storage/bootstrap?ts=${Date.now()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<ServerBootstrapResponse>;
    if (!body || body.ok !== true) return null;
    return {
      ok: true,
      portalData:
        body.portalData && typeof body.portalData === 'object'
          ? (body.portalData as PortalData)
          : null,
      accounts: Array.isArray(body.accounts) ? (body.accounts as StoredUserAccount[]) : [],
      updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : null,
    };
  } catch {
    return null;
  }
}

/**
 * Menyimpan snapshot PortalData secara permanen ke server Express (di samping localStorage).
 */
export async function savePersistedPortalData(
  data: PortalData,
  fetchFn: typeof fetch = fetch
): Promise<boolean> {
  try {
    const res = await fetchFn('/api/storage/portal', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Menyimpan daftar akun (dengan password ter-hash PBKDF2) ke server Express (di samping localStorage).
 */
export async function savePersistedAccounts(
  accounts: StoredUserAccount[],
  fetchFn: typeof fetch = fetch
): Promise<boolean> {
  try {
    const res = await fetchFn('/api/storage/accounts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accounts }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
