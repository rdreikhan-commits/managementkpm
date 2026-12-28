import { ALL_PORTAL_TABS, ROLE_PRESETS } from '../constants/schema';
import type { AuthUser, PortalTabId, RoleName } from '../types/portal';

const USERS_STORAGE_KEY = 'kpm_local_users_v1';
const SESSION_STORAGE_KEY = 'kpm_active_session_v1';
const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH_BITS = 256;

export interface StoredUserAccount {
  id: string;
  email: string; // normalized lowercase email or username
  nama: string;
  role: RoleName;
  allowedTabs: PortalTabId[];
  status: 'AKTIF' | 'NONAKTIF';
  passwordHash: string;
  salt: string;
  iterations: number;
  createdAt: string;
  updatedAt: string;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallback = new Map<string, string>();
const fallbackStorage: KeyValueStorage = {
  getItem: (key) => memoryFallback.get(key) ?? null,
  setItem: (key, value) => {
    memoryFallback.set(key, value);
  },
  removeItem: (key) => {
    memoryFallback.delete(key);
  },
};

function getPersistentStorage(): KeyValueStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return fallbackStorage;
}

function getSessionStorage(): KeyValueStorage {
  // Gunakan localStorage agar sesi login tetap bertahan saat halaman di-refresh atau tab dibuka ulang
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // fallback ke sessionStorage bila localStorage diblokir
  }
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return fallbackStorage;
}

function getCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto;
  }
  throw new Error('Browser tidak mendukung Web Crypto API untuk enkripsi kata sandi.');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function normalizeIdentifier(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateIdentifier(raw: string): string | null {
  const cleaned = normalizeIdentifier(raw);
  if (!cleaned) return 'Email atau username wajib diisi.';
  if (cleaned.length < 3) return 'Email atau username minimal 3 karakter.';
  if (cleaned.length > 100) return 'Email atau username terlalu panjang.';
  if (/\s/.test(cleaned)) return 'Email atau username tidak boleh mengandung spasi.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Kata sandi wajib diisi.';
  if (password.length < 6) return 'Kata sandi minimal 6 karakter.';
  if (password.length > 128) return 'Kata sandi terlalu panjang.';
  return null;
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  getCrypto().getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(
  password: string,
  saltHex: string,
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const subtle = getCrypto().subtle;
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength
  ) as ArrayBuffer;
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH_BITS
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function verifyPassword(
  password: string,
  stored: Pick<StoredUserAccount, 'passwordHash' | 'salt' | 'iterations'>
): Promise<boolean> {
  const candidate = await hashPassword(password, stored.salt, stored.iterations || PBKDF2_ITERATIONS);
  return constantTimeEqualHex(candidate, stored.passwordHash);
}

function toAuthUser(account: StoredUserAccount): AuthUser {
  const validRole: RoleName = ROLE_PRESETS[account.role] ? account.role : 'VIEWER';
  const tabs =
    Array.isArray(account.allowedTabs) && account.allowedTabs.length > 0
      ? account.allowedTabs
      : ROLE_PRESETS[validRole].tabs;
  return {
    id: account.id,
    email: account.email,
    displayName: account.nama,
    role: validRole,
    allowedTabs: tabs,
    status: account.status,
    loginAt: new Date().toISOString(),
  };
}

export function loadStoredAccounts(storage: KeyValueStorage = getPersistentStorage()): StoredUserAccount[] {
  try {
    const raw = storage.getItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (u): u is StoredUserAccount =>
        Boolean(u && typeof u.email === 'string' && typeof u.passwordHash === 'string' && typeof u.salt === 'string')
    );
  } catch {
    return [];
  }
}

export function replaceStoredAccounts(
  accounts: StoredUserAccount[],
  storage: KeyValueStorage = getPersistentStorage()
): void {
  storage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
}

function saveStoredAccounts(accounts: StoredUserAccount[], storage: KeyValueStorage = getPersistentStorage()): void {
  storage.setItem(USERS_STORAGE_KEY, JSON.stringify(accounts));
}

export function needsInitialAdminSetup(storage: KeyValueStorage = getPersistentStorage()): boolean {
  return loadStoredAccounts(storage).length === 0;
}

export function hasSuperAdmin(storage: KeyValueStorage = getPersistentStorage()): boolean {
  return loadStoredAccounts(storage).some((u) => u.role === 'SUPER_ADMIN');
}

export function getActiveSession(
  sessionStore: KeyValueStorage = getSessionStorage(),
  userStore: KeyValueStorage = getPersistentStorage()
): AuthUser | null {
  try {
    const raw = sessionStore.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed.email || typeof parsed.email !== 'string') return null;

    // Re-sync role, tabs, and active status against stored accounts
    const account = loadStoredAccounts(userStore).find(
      (u) => u.email === normalizeIdentifier(parsed.email!)
    );
    if (!account || account.status !== 'AKTIF') {
      sessionStore.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return toAuthUser(account);
  } catch {
    return null;
  }
}

function persistSession(user: AuthUser, sessionStore: KeyValueStorage = getSessionStorage()): void {
  // Store only non-sensitive identity metadata (never password hashes or secrets)
  sessionStore.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      allowedTabs: user.allowedTabs,
      status: user.status,
      loginAt: user.loginAt,
    })
  );
}

export async function registerLocalAccount(
  input: { nama: string; identifier: string; password: string; role: RoleName },
  stores?: { users?: KeyValueStorage; session?: KeyValueStorage }
): Promise<AuthUser> {
  const userStore = stores?.users ?? getPersistentStorage();
  const sessionStore = stores?.session ?? getSessionStorage();

  const nama = input.nama.trim();
  if (nama.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }
  const idErr = validateIdentifier(input.identifier);
  if (idErr) throw new Error(idErr);
  const passErr = validatePassword(input.password);
  if (passErr) throw new Error(passErr);

  const validRole: RoleName = ROLE_PRESETS[input.role] ? input.role : 'SUPIR';
  const accounts = loadStoredAccounts(userStore);

  if (validRole === 'SUPER_ADMIN' && accounts.some((u) => u.role === 'SUPER_ADMIN')) {
    throw new Error(
      'Akun Super Admin sudah terdaftar. Pilih peran lain atau minta Super Admin menambahkan akses.'
    );
  }

  const email = normalizeIdentifier(input.identifier);
  if (accounts.some((u) => u.email === email)) {
    throw new Error('Email atau username sudah terdaftar. Silakan masuk atau gunakan akun lain.');
  }

  const salt = generateSaltHex();
  const passwordHash = await hashPassword(input.password, salt);
  const now = new Date().toISOString();
  const allowedTabs =
    validRole === 'SUPER_ADMIN'
      ? ALL_PORTAL_TABS.map((t) => t.id)
      : [...ROLE_PRESETS[validRole].tabs];

  const createdAccount: StoredUserAccount = {
    id: `USR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    nama,
    role: validRole,
    allowedTabs,
    status: 'AKTIF',
    passwordHash,
    salt,
    iterations: PBKDF2_ITERATIONS,
    createdAt: now,
    updatedAt: now,
  };

  saveStoredAccounts([...accounts, createdAccount], userStore);
  const sessionUser = toAuthUser(createdAccount);
  persistSession(sessionUser, sessionStore);
  return sessionUser;
}

export async function setupInitialAdmin(
  input: { nama: string; identifier: string; password: string },
  stores?: { users?: KeyValueStorage; session?: KeyValueStorage }
): Promise<AuthUser> {
  const userStore = stores?.users ?? getPersistentStorage();
  const sessionStore = stores?.session ?? getSessionStorage();

  if (loadStoredAccounts(userStore).length > 0) {
    throw new Error('Akun Admin awal sudah dibuat. Silakan masuk menggunakan form login.');
  }

  return registerLocalAccount(
    {
      nama: input.nama,
      identifier: input.identifier,
      password: input.password,
      role: 'SUPER_ADMIN',
    },
    { users: userStore, session: sessionStore }
  );
}

export async function signInWithCredentials(
  identifier: string,
  password: string,
  stores?: { users?: KeyValueStorage; session?: KeyValueStorage }
): Promise<AuthUser> {
  const userStore = stores?.users ?? getPersistentStorage();
  const sessionStore = stores?.session ?? getSessionStorage();

  const idErr = validateIdentifier(identifier);
  if (idErr) throw new Error(idErr);
  if (!password) throw new Error('Kata sandi wajib diisi.');

  const email = normalizeIdentifier(identifier);
  const accounts = loadStoredAccounts(userStore);
  if (accounts.length === 0) {
    throw new Error('Belum ada akun terdaftar. Silakan buka tab Daftar untuk membuat akun baru.');
  }

  const account = accounts.find((u) => u.email === email);
  if (!account) {
    throw new Error('Email / username atau kata sandi salah.');
  }

  const isMatch = await verifyPassword(password, account);
  if (!isMatch) {
    throw new Error('Email / username atau kata sandi salah.');
  }

  if (account.status !== 'AKTIF') {
    throw new Error('Akun ini sedang dinonaktifkan. Hubungi Super Admin.');
  }

  const sessionUser = toAuthUser(account);
  persistSession(sessionUser, sessionStore);
  return sessionUser;
}

export async function upsertLocalAccount(
  entry: {
    email: string;
    nama: string;
    role: RoleName;
    allowedTabs: PortalTabId[];
    status: 'AKTIF' | 'NONAKTIF';
    password?: string;
    previousEmail?: string;
  },
  userStore: KeyValueStorage = getPersistentStorage()
): Promise<StoredUserAccount> {
  const idErr = validateIdentifier(entry.email);
  if (idErr) throw new Error(idErr);
  const nama = entry.nama.trim();
  if (nama.length < 2) throw new Error('Nama lengkap minimal 2 karakter.');

  const email = normalizeIdentifier(entry.email);
  const lookupEmail = entry.previousEmail ? normalizeIdentifier(entry.previousEmail) : email;
  const accounts = loadStoredAccounts(userStore);
  const existingIdx = accounts.findIndex((u) => u.email === lookupEmail);

  const tabs: PortalTabId[] =
    entry.allowedTabs.length > 0 ? Array.from(new Set(entry.allowedTabs)) : ['dashboard'];
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    const duplicate = accounts.findIndex((u, i) => i !== existingIdx && u.email === email);
    if (duplicate >= 0) {
      throw new Error(`Akun "${email}" sudah digunakan pengguna lain.`);
    }
    const existing = accounts[existingIdx];
    let passwordHash = existing.passwordHash;
    let salt = existing.salt;
    let iterations = existing.iterations;
    if (entry.password && entry.password.length > 0) {
      const passErr = validatePassword(entry.password);
      if (passErr) throw new Error(passErr);
      salt = generateSaltHex();
      passwordHash = await hashPassword(entry.password, salt);
      iterations = PBKDF2_ITERATIONS;
    }

    const updated: StoredUserAccount = {
      ...existing,
      email,
      nama,
      role: entry.role,
      allowedTabs: tabs,
      status: entry.status,
      passwordHash,
      salt,
      iterations,
      updatedAt: now,
    };
    accounts[existingIdx] = updated;
    saveStoredAccounts(accounts, userStore);
    return updated;
  }

  // Creating new staff account requires password
  const passErr = validatePassword(entry.password || '');
  if (passErr) throw new Error(`Password akun baru wajib diisi (${passErr.toLowerCase()})`);

  const salt = generateSaltHex();
  const passwordHash = await hashPassword(entry.password!, salt);
  const created: StoredUserAccount = {
    id: `USR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email,
    nama,
    role: entry.role,
    allowedTabs: tabs,
    status: entry.status,
    passwordHash,
    salt,
    iterations: PBKDF2_ITERATIONS,
    createdAt: now,
    updatedAt: now,
  };
  saveStoredAccounts([...accounts, created], userStore);
  return created;
}

export function deleteLocalAccount(
  targetEmail: string,
  currentActorEmail: string,
  userStore: KeyValueStorage = getPersistentStorage()
): void {
  const email = normalizeIdentifier(targetEmail);
  if (email === normalizeIdentifier(currentActorEmail)) {
    throw new Error('Tidak dapat menghapus akun yang sedang aktif digunakan.');
  }
  const accounts = loadStoredAccounts(userStore);
  const remaining = accounts.filter((u) => u.email !== email);
  if (remaining.length === 0) {
    throw new Error('Minimal harus ada 1 akun aktif di sistem.');
  }
  saveStoredAccounts(remaining, userStore);
}

export function signOutLocal(sessionStore: KeyValueStorage = getSessionStorage()): void {
  sessionStore.removeItem(SESSION_STORAGE_KEY);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export interface TeamAccountPreset {
  email: string;
  nama: string;
  role: RoleName;
  scopeSummary: string;
}

export const TEAM_ACCOUNT_PRESETS: TeamAccountPreset[] = [
  {
    email: 'superadmin@kpmtrans.co.id',
    nama: 'Super Admin KPM',
    role: 'SUPER_ADMIN',
    scopeSummary: 'Dasbor Pusat · Semua Akun & Kelola Hak Akses',
  },
  {
    email: 'manager@kpmtrans.co.id',
    nama: 'Manager Operasional',
    role: 'MANAGER_OPS',
    scopeSummary: 'Dasbor Pusat · Semua Akun & Biaya Operasional',
  },
  {
    email: 'kepalasupir@kpmtrans.co.id',
    nama: 'Kepala Supir KPM',
    role: 'KEPALA_SUPIR',
    scopeSummary: 'Dasbor Pusat · Semua Supir, SIM & Evaluasi',
  },
  {
    email: 'mekanik@kpmtrans.co.id',
    nama: 'Mekanik Bengkel',
    role: 'MEKANIK',
    scopeSummary: 'Data Akun Sendiri · Masuk ke Dasbor Pusat',
  },
  {
    email: 'inspeksi@kpmtrans.co.id',
    nama: 'Petugas Inspeksi & K3',
    role: 'PETUGAS_INSPEKSI',
    scopeSummary: 'Data Akun Sendiri · Masuk ke Dasbor Pusat',
  },
  {
    email: 'supir@kpmtrans.co.id',
    nama: 'Pengemudi KPM',
    role: 'SUPIR',
    scopeSummary: 'Data Akun Sendiri · Masuk ke Dasbor Pusat',
  },
  {
    email: 'viewer@kpmtrans.co.id',
    nama: 'Viewer / Auditor',
    role: 'VIEWER',
    scopeSummary: 'Dasbor Pusat · Pemantauan Read-Only',
  },
];

export function getMissingTeamPresets(
  userStore: KeyValueStorage = getPersistentStorage()
): TeamAccountPreset[] {
  const existing = loadStoredAccounts(userStore);
  const existingEmails = new Set(existing.map((a) => normalizeIdentifier(a.email)));
  const hasAdmin = existing.some((a) => a.role === 'SUPER_ADMIN');

  return TEAM_ACCOUNT_PRESETS.filter((preset) => {
    if (existingEmails.has(normalizeIdentifier(preset.email))) return false;
    if (preset.role === 'SUPER_ADMIN' && hasAdmin) return false;
    return true;
  });
}

export interface TeamPackProvisionResult {
  created: StoredUserAccount[];
  skipped: string[];
  sessionUser: AuthUser | null;
}

/**
 * Provisions a multi-role set of KPM Trans accounts using a password chosen by the operator.
 * Never embeds hardcoded credentials; every account receives its own unique random PBKDF2 salt.
 */
export async function provisionTeamAccountPack(
  input: {
    password: string;
    roles?: RoleName[];
    autoSignInSuperAdmin?: boolean;
  },
  stores?: { users?: KeyValueStorage; session?: KeyValueStorage }
): Promise<TeamPackProvisionResult> {
  const userStore = stores?.users ?? getPersistentStorage();
  const sessionStore = stores?.session ?? getSessionStorage();

  const passErr = validatePassword(input.password);
  if (passErr) throw new Error(passErr);

  const selectedRoleSet =
    Array.isArray(input.roles) && input.roles.length > 0 ? new Set(input.roles) : null;
  const targets = selectedRoleSet
    ? TEAM_ACCOUNT_PRESETS.filter((p) => selectedRoleSet.has(p.role))
    : TEAM_ACCOUNT_PRESETS;

  if (targets.length === 0) {
    throw new Error('Pilih minimal 1 peran untuk dibuatkan akun.');
  }

  const existing = loadStoredAccounts(userStore);
  const existingEmails = new Set(existing.map((u) => normalizeIdentifier(u.email)));
  let adminExists = existing.some((u) => u.role === 'SUPER_ADMIN');

  const created: StoredUserAccount[] = [];
  const skipped: string[] = [];
  const now = new Date().toISOString();

  for (const preset of targets) {
    const email = normalizeIdentifier(preset.email);
    if (existingEmails.has(email) || (preset.role === 'SUPER_ADMIN' && adminExists)) {
      skipped.push(email);
      continue;
    }

    const salt = generateSaltHex();
    const passwordHash = await hashPassword(input.password, salt);
    const allowedTabs =
      preset.role === 'SUPER_ADMIN'
        ? ALL_PORTAL_TABS.map((t) => t.id)
        : [...ROLE_PRESETS[preset.role].tabs];

    const account: StoredUserAccount = {
      id: `USR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email,
      nama: preset.nama,
      role: preset.role,
      allowedTabs,
      status: 'AKTIF',
      passwordHash,
      salt,
      iterations: PBKDF2_ITERATIONS,
      createdAt: now,
      updatedAt: now,
    };

    created.push(account);
    existingEmails.add(email);
    if (preset.role === 'SUPER_ADMIN') {
      adminExists = true;
    }
  }

  if (created.length === 0) {
    throw new Error('Semua akun jabatan yang dipilih sudah terdaftar sebelumnya.');
  }

  saveStoredAccounts([...existing, ...created], userStore);

  let sessionUser: AuthUser | null = null;
  if (input.autoSignInSuperAdmin) {
    const adminAcc =
      created.find((a) => a.role === 'SUPER_ADMIN') ?? created[0] ?? null;
    if (adminAcc) {
      sessionUser = toAuthUser(adminAcc);
      persistSession(sessionUser, sessionStore);
    }
  }

  return { created, skipped, sessionUser };
}

