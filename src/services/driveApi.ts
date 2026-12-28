import { SheetsAuthError } from './sheetsApi';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const EVIDENCE_FOLDER_NAME = 'KPM Trans - Bukti Maintenance';

export interface UploadedDriveFile {
  id: string;
  name: string;
  webViewLink: string;
  mimeType: string;
}

export class DrivePermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DrivePermissionError';
  }
}

async function driveJsonFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new SheetsAuthError('Sesi Google Anda berakhir. Silakan masuk kembali.');
  }

  if (res.status === 403) {
    throw new DrivePermissionError(
      'Izin Google Drive belum aktif pada sesi ini. Klik "Masuk Ulang & Beri Izin" untuk mengaktifkan upload bukti ke Google Drive.'
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = `Google Drive API error (${res.status})`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

/**
 * Finds or creates the dedicated "KPM Trans - Bukti Maintenance" folder in user's Google Drive.
 */
async function ensureEvidenceFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name='${EVIDENCE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await driveJsonFetch<{ files?: { id: string; name: string }[] }>(
    `${DRIVE_API_BASE}/files?q=${query}&fields=files(id,name)&pageSize=1`,
    accessToken
  );

  if (searchRes.files && searchRes.files.length > 0) {
    return searchRes.files[0].id;
  }

  const createRes = await driveJsonFetch<{ id: string }>(
    `${DRIVE_API_BASE}/files?fields=id`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: EVIDENCE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );

  return createRes.id;
}

/**
 * Uploads an evidence file (photo, invoice, PDF, berita acara) to Google Drive
 * inside "KPM Trans - Bukti Maintenance" and returns its direct view link.
 */
export async function uploadEvidenceToDrive(
  accessToken: string,
  file: File,
  categoryPrefix: string
): Promise<UploadedDriveFile> {
  const folderId = await ensureEvidenceFolder(accessToken);

  const safeStamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);
  const cleanName = `${categoryPrefix}_${safeStamp}_${file.name.replace(/\s+/g, '_')}`;

  const metadata = {
    name: cleanName,
    parents: [folderId],
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  formData.append('file', file);

  const uploaded = await driveJsonFetch<UploadedDriveFile>(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,webViewLink,mimeType`,
    accessToken,
    {
      method: 'POST',
      body: formData,
    }
  );

  return {
    id: uploaded.id,
    name: uploaded.name,
    mimeType: uploaded.mimeType || file.type,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}
