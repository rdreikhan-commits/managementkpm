import type { PortalData } from '../types/portal';
import type { AppsScriptAction, AppsScriptActor } from './appsScriptClient';

export interface SheetsV4StatusResponse {
  configured: boolean;
  serviceAccountEmail: string | null;
  spreadsheetId: string;
  credentialSource: 'json' | 'split_env' | 'none';
  error?: string;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
  }
}

/**
 * Mengecek apakah backend Express sudah memiliki kredensial Service Account Google Sheets API v4.
 */
export async function fetchSheetsV4Status(
  spreadsheetId?: string,
  fetchFn: typeof fetch = fetch
): Promise<SheetsV4StatusResponse> {
  const params = new URLSearchParams();
  if (spreadsheetId && spreadsheetId.trim()) {
    params.set('spreadsheetId', spreadsheetId.trim());
  }
  const url = params.toString() ? `/api/sheets/status?${params.toString()}` : '/api/sheets/status';
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        configured: false,
        serviceAccountEmail: null,
        spreadsheetId: spreadsheetId || '',
        credentialSource: 'none',
      };
    }
    const body = await parseJsonSafe(res);
    return {
      configured: body.configured === true,
      serviceAccountEmail:
        typeof body.serviceAccountEmail === 'string' ? body.serviceAccountEmail : null,
      spreadsheetId: typeof body.spreadsheetId === 'string' ? body.spreadsheetId : spreadsheetId || '',
      credentialSource:
        body.credentialSource === 'json' || body.credentialSource === 'split_env'
          ? body.credentialSource
          : 'none',
      error: typeof body.error === 'string' ? body.error : undefined,
    };
  } catch {
    return {
      configured: false,
      serviceAccountEmail: null,
      spreadsheetId: spreadsheetId || '',
      credentialSource: 'none',
    };
  }
}

/**
 * Membaca seluruh data portal dari Google Sheets via backend resmi Google Sheets API v4.
 */
export async function fetchFromSheetsV4(
  spreadsheetId?: string,
  fetchFn: typeof fetch = fetch
): Promise<{ data: PortalData; spreadsheetId: string }> {
  const params = new URLSearchParams();
  if (spreadsheetId && spreadsheetId.trim()) {
    params.set('spreadsheetId', spreadsheetId.trim());
  }
  params.set('ts', String(Date.now()));

  const res = await fetchFn(`/api/sheets/data?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const body = await parseJsonSafe(res);
  if (!res.ok || body.ok !== true || !body.data) {
    throw new Error(String(body.error || 'Gagal menarik data dari Google Sheets API v4.'));
  }

  return {
    data: body.data as PortalData,
    spreadsheetId: String(body.spreadsheetId || spreadsheetId || ''),
  };
}

/**
 * Mengirim mutasi data portal ke backend resmi Google Sheets API v4 (/api/sheets/action).
 */
export async function postActionToSheetsV4(
  action: AppsScriptAction,
  payload: unknown,
  actor?: AppsScriptActor,
  spreadsheetId?: string,
  fetchFn: typeof fetch = fetch
): Promise<{ result?: Record<string, unknown>; data: PortalData; spreadsheetId: string }> {
  const res = await fetchFn('/api/sheets/action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      action,
      payload,
      actor: actor || null,
      spreadsheetId: spreadsheetId?.trim() || undefined,
    }),
  });
  const body = await parseJsonSafe(res);
  if (!res.ok || body.ok !== true || !body.data) {
    throw new Error(String(body.error || 'Gagal menyimpan data ke Google Sheets API v4.'));
  }

  return {
    result:
      body.result && typeof body.result === 'object'
        ? (body.result as Record<string, unknown>)
        : undefined,
    data: body.data as PortalData,
    spreadsheetId: String(body.spreadsheetId || spreadsheetId || ''),
  };
}

/**
 * Append baris baru langsung ke tab Google Sheets melalui endpoint /api/sheets/append.
 */
export async function appendRowViaSheetsV4(
  sheetName: string,
  values: (string | number)[],
  spreadsheetId?: string,
  fetchFn: typeof fetch = fetch
): Promise<{ updatedRange: string; rowNumber: number | null }> {
  const res = await fetchFn('/api/sheets/append', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sheetName,
      values,
      spreadsheetId: spreadsheetId?.trim() || undefined,
    }),
  });
  const body = await parseJsonSafe(res);
  if (!res.ok || body.ok !== true) {
    throw new Error(String(body.error || 'Gagal menambahkan baris ke Google Sheets API v4.'));
  }
  return {
    updatedRange: String(body.updatedRange || ''),
    rowNumber: typeof body.rowNumber === 'number' ? body.rowNumber : null,
  };
}
