import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', '.data');

export interface PersistedStateBundle {
  portalData: Record<string, unknown> | null;
  accounts: Record<string, unknown>[];
  updatedAt: string | null;
}

export class PersistentJsonStore {
  private readonly dirPath: string;
  private readonly portalFile: string;
  private readonly accountsFile: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dirPath: string = DEFAULT_DATA_DIR) {
    this.dirPath = dirPath;
    this.portalFile = path.join(dirPath, 'portal-data.json');
    this.accountsFile = path.join(dirPath, 'accounts.json');
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.dirPath, { recursive: true });
  }

  private async atomicWriteJson(targetPath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(data, null, 2);
    await fs.writeFile(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
    await fs.rename(tmpPath, targetPath);
  }

  private async readJsonSafe<T>(targetPath: string, fallback: T): Promise<T> {
    try {
      const raw = await fs.readFile(targetPath, 'utf8');
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async readPortalData(): Promise<{ data: Record<string, unknown> | null; updatedAt: string | null }> {
    const parsed = await this.readJsonSafe<{
      data?: Record<string, unknown> | null;
      updatedAt?: string | null;
    }>(this.portalFile, {});
    const data =
      parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : null;
    return { data, updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null };
  }

  async savePortalData(data: Record<string, unknown>): Promise<string> {
    const updatedAt = new Date().toISOString();
    const op = this.writeQueue.then(() =>
      this.atomicWriteJson(this.portalFile, { data, updatedAt })
    );
    this.writeQueue = op.catch(() => {});
    await op;
    return updatedAt;
  }

  async readAccounts(): Promise<{ accounts: Record<string, unknown>[]; updatedAt: string | null }> {
    const parsed = await this.readJsonSafe<{
      accounts?: unknown;
      updatedAt?: string | null;
    }>(this.accountsFile, {});
    const accounts = Array.isArray(parsed.accounts)
      ? parsed.accounts.filter(
          (item): item is Record<string, unknown> =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as Record<string, unknown>).email === 'string' &&
                typeof (item as Record<string, unknown>).passwordHash === 'string' &&
                typeof (item as Record<string, unknown>).salt === 'string'
            )
        )
      : [];
    return {
      accounts,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  }

  async saveAccounts(accounts: Record<string, unknown>[]): Promise<string> {
    const sanitized = accounts.filter(
      (item): item is Record<string, unknown> =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.email === 'string' &&
            typeof item.passwordHash === 'string' &&
            typeof item.salt === 'string'
        )
    );
    const updatedAt = new Date().toISOString();
    const op = this.writeQueue.then(() =>
      this.atomicWriteJson(this.accountsFile, { accounts: sanitized, updatedAt })
    );
    this.writeQueue = op.catch(() => {});
    await op;
    return updatedAt;
  }

  async readBootstrap(): Promise<PersistedStateBundle> {
    const [portal, acc] = await Promise.all([this.readPortalData(), this.readAccounts()]);
    return {
      portalData: portal.data,
      accounts: acc.accounts,
      updatedAt: portal.updatedAt || acc.updatedAt,
    };
  }
}

export const defaultPersistentStore = new PersistentJsonStore();
