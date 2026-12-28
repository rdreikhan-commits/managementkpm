import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_SHEETS_V4_ACTIONS,
  appendRowToSheetV4,
  executeSheetsV4Action,
  fetchPortalDataV4,
  getSheetsV4Status,
  isAllowedSheetName,
  isValidSpreadsheetId,
  resolveSpreadsheetId,
} from './server/sheetsV4Service';
import { defaultPersistentStore } from './server/persistentStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // Header keamanan dasar untuk semua respons API
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // =========================================================================
  // PENYIMPANAN PERMANEN DATA & AKUN (Agar tidak hilang saat refresh)
  // =========================================================================
  app.get('/api/storage/bootstrap', async (_req: Request, res: Response) => {
    try {
      const bundle = await defaultPersistentStore.readBootstrap();
      return res.json({ ok: true, ...bundle });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membaca penyimpanan server.';
      return res.status(500).json({ ok: false, error: message });
    }
  });

  app.put('/api/storage/portal', async (req: Request, res: Response) => {
    try {
      const body = req.body as { data?: unknown };
      if (!body || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
        return res.status(400).json({ ok: false, error: 'Payload data portal tidak valid.' });
      }
      const portalObj = body.data as Record<string, unknown>;
      if (!Array.isArray(portalObj.kendaraan) || !Array.isArray(portalObj.supir)) {
        return res.status(400).json({ ok: false, error: 'Struktur data portal tidak lengkap.' });
      }
      const updatedAt = await defaultPersistentStore.savePortalData(portalObj);
      return res.json({ ok: true, updatedAt });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan data portal.';
      return res.status(500).json({ ok: false, error: message });
    }
  });

  app.put('/api/storage/accounts', async (req: Request, res: Response) => {
    try {
      const body = req.body as { accounts?: unknown };
      if (!body || !Array.isArray(body.accounts)) {
        return res.status(400).json({ ok: false, error: 'Payload akun harus berupa array.' });
      }
      if (body.accounts.length > 500) {
        return res.status(400).json({ ok: false, error: 'Jumlah akun melebihi batas wajar.' });
      }
      const updatedAt = await defaultPersistentStore.saveAccounts(
        body.accounts as Record<string, unknown>[]
      );
      return res.json({ ok: true, updatedAt });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan data akun.';
      return res.status(500).json({ ok: false, error: message });
    }
  });

  // 1. Cek status konfigurasi Service Account Google Sheets API v4 (tanpa membocorkan private key)
  app.get('/api/sheets/status', (req: Request, res: Response) => {
    const queryId = typeof req.query.spreadsheetId === 'string' ? req.query.spreadsheetId : undefined;
    if (queryId && !isValidSpreadsheetId(queryId.trim())) {
      return res.status(400).json({
        ok: false,
        error: 'Format Spreadsheet ID tidak valid.',
      });
    }
    const status = getSheetsV4Status(queryId);
    return res.json({ ok: true, ...status });
  });

  // 2. Baca seluruh 13 tab data manajemen KPM Trans langsung via Google Sheets API v4
  app.get('/api/sheets/data', async (req: Request, res: Response) => {
    try {
      const queryId =
        typeof req.query.spreadsheetId === 'string' ? req.query.spreadsheetId.trim() : undefined;
      if (queryId && !isValidSpreadsheetId(queryId)) {
        return res.status(400).json({ ok: false, error: 'Format Spreadsheet ID tidak valid.' });
      }
      const spreadsheetId = resolveSpreadsheetId(queryId);
      const data = await fetchPortalDataV4(spreadsheetId);
      return res.json({ ok: true, spreadsheetId, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membaca data Google Sheets.';
      return res.status(502).json({ ok: false, error: message });
    }
  });

  // 3. Eksekusi aksi mutasi portal (tambah/ubah/hapus/setup/restore) via Google Sheets API v4
  app.post('/api/sheets/action', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        action?: unknown;
        payload?: unknown;
        actor?: { email?: string; name?: string } | null;
        spreadsheetId?: unknown;
      };

      const action = typeof body?.action === 'string' ? body.action.trim() : '';
      if (!action || !ALLOWED_SHEETS_V4_ACTIONS.has(action as never)) {
        return res.status(400).json({
          ok: false,
          error: 'Parameter action tidak valid.',
        });
      }

      const rawSheetId =
        typeof body?.spreadsheetId === 'string' ? body.spreadsheetId.trim() : undefined;
      if (rawSheetId && !isValidSpreadsheetId(rawSheetId)) {
        return res.status(400).json({ ok: false, error: 'Format Spreadsheet ID tidak valid.' });
      }

      const spreadsheetId = resolveSpreadsheetId(rawSheetId);
      const outcome = await executeSheetsV4Action(
        spreadsheetId,
        action,
        body?.payload,
        body?.actor
      );
      return res.json({
        ok: true,
        spreadsheetId: outcome.spreadsheetId,
        result: outcome.result,
        data: outcome.data,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menulis ke Google Sheets.';
      return res.status(502).json({ ok: false, error: message });
    }
  });

  // 4. Endpoint append langsung ke tab Google Sheet (values.append resmi Google Sheets API v4)
  app.post('/api/sheets/append', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        sheetName?: unknown;
        values?: unknown;
        spreadsheetId?: unknown;
      };

      const sheetName = typeof body?.sheetName === 'string' ? body.sheetName.trim() : '';
      if (!sheetName || !isAllowedSheetName(sheetName)) {
        return res.status(400).json({
          ok: false,
          error: 'Nama tab sheetName tidak valid atau tidak terdaftar dalam skema KPM Trans.',
        });
      }

      if (!Array.isArray(body?.values) || body.values.length === 0 || body.values.length > 60) {
        return res.status(400).json({
          ok: false,
          error: 'Parameter values wajib berupa array kolom yang tidak kosong (maksimal 60 kolom).',
        });
      }

      const rawSheetId =
        typeof body?.spreadsheetId === 'string' ? body.spreadsheetId.trim() : undefined;
      if (rawSheetId && !isValidSpreadsheetId(rawSheetId)) {
        return res.status(400).json({ ok: false, error: 'Format Spreadsheet ID tidak valid.' });
      }

      const spreadsheetId = resolveSpreadsheetId(rawSheetId);
      const appended = await appendRowToSheetV4(spreadsheetId, sheetName, body.values);
      return res.json({
        ok: true,
        spreadsheetId,
        sheetName: sheetName.toUpperCase(),
        ...appended,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menambahkan baris ke Google Sheets.';
      return res.status(502).json({ ok: false, error: message });
    }
  });

  // Fallback 404 JSON untuk endpoint /api yang tidak dikenal
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal Maintenance KPM Trans server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server Portal Maintenance KPM Trans:', err);
  process.exit(1);
});
