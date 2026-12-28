import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchFromAppsScript,
  mapAppsScriptResponseToPortalData,
  postToAppsScript,
  validateAppsScriptUrl,
} from './appsScriptClient';
import { generateCodeGs } from '../utils/appsScriptGenerator';

const VALID_URL =
  'https://script.google.com/macros/s/AKfycbx1234567890_test/exec';

describe('validateAppsScriptUrl', () => {
  it('accepts valid HTTPS Apps Script /exec URL', () => {
    const res = validateAppsScriptUrl(VALID_URL);
    assert.equal(res.valid, true);
    assert.equal(res.url, VALID_URL);
  });

  it('accepts valid Workspace Apps Script /exec URL', () => {
    const wsUrl =
      'https://script.google.com/a/macros/kpmtrans.co.id/s/AKfycbx_test/exec';
    const res = validateAppsScriptUrl(wsUrl);
    assert.equal(res.valid, true);
    assert.equal(res.url, wsUrl);
  });

  it('rejects non-HTTPS, arbitrary domains, javascript:, and /dev URLs', () => {
    assert.equal(validateAppsScriptUrl('').valid, false);
    assert.equal(
      validateAppsScriptUrl('http://script.google.com/macros/s/abc/exec').valid,
      false
    );
    assert.equal(
      validateAppsScriptUrl('https://evil.example.com/macros/s/abc/exec').valid,
      false
    );
    assert.equal(validateAppsScriptUrl('javascript:alert(1)').valid, false);
    const devRes = validateAppsScriptUrl(
      'https://script.google.com/macros/s/AKfycbx123/dev'
    );
    assert.equal(devRes.valid, false);
    assert.match(devRes.error || '', /\/exec/);
  });
});

describe('mapAppsScriptResponseToPortalData', () => {
  it('maps raw 2D sheet rows and parses formatted Rupiah & allowedTabs', () => {
    const mapped = mapAppsScriptResponseToPortalData({
      spreadsheetName: 'DATABASE MAINTENANCE KPM TRANS',
      existingSheets: ['DASHBOARD', 'MASTER_KENDARAAN', 'DATA_PERBAIKAN'],
      syncedAt: '27/12/2026 10:00:00',
      kendaraan: [
        [
          'KND-001',
          'B 1107 KPM',
          'KPM107',
          'Toyota',
          'HiAce Commuter',
          '2023',
          'MHK123',
          '52.300',
          'AKTIF',
          '01/12/2026',
        ],
      ],
      perbaikan: [
        [
          'PRB-0001',
          '27/12/2026',
          'KPM107',
          '52.300',
          'Servis Rutin',
          'Ganti oli',
          'Oli kotor',
          'Ganti oli mesin',
          'Bengkel KPM',
          'Rp 500.000',
          'Rp 250.000',
          '',
          '',
          'PROSES',
          '',
          'Catatan',
        ],
      ],
      hakAkses: [
        [
          'mekanik@kpm.local',
          'Budi',
          'MEKANIK',
          'dashboard,perbaikan',
          'AKTIF',
          '27/12/2026',
        ],
      ],
    });

    assert.equal(mapped.kendaraan.length, 1);
    assert.equal(mapped.kendaraan[0].kmTerakhir, 52300);
    assert.equal(mapped.perbaikan[0].biayaSparepart, 500000);
    assert.equal(mapped.perbaikan[0].biayaJasa, 250000);
    assert.equal(mapped.perbaikan[0].totalBiaya, 750000);
    assert.deepEqual(mapped.hakAkses[0].allowedTabs, ['dashboard', 'perbaikan']);
    assert.equal(mapped.missingSheets.length, 10);
  });

  it('maps extended 13-column MASTER_SUPIR rows including birth date, hire date, SIM, and KTP', () => {
    const mapped = mapAppsScriptResponseToPortalData({
      supir: [
        [
          'SPR-001',
          'Ahmad Fauzi',
          '08123456789',
          'SIM-001',
          'B1 Umum',
          '15/08/2028',
          'Bandung',
          'AKTIF',
          '01/01/2025',
          '10/04/1990',
          '05/03/2022',
          'https://drive.google.com/sim',
          'https://drive.google.com/ktp',
        ],
      ],
    });
    assert.equal(mapped.supir[0].tanggalLahir, '10/04/1990');
    assert.equal(mapped.supir[0].mulaiBekerja, '05/03/2022');
    assert.equal(mapped.supir[0].fotoSim, 'https://drive.google.com/sim');
    assert.equal(mapped.supir[0].fotoKtp, 'https://drive.google.com/ktp');
  });
});

describe('fetchFromAppsScript & postToAppsScript', () => {
  it('sends CORS-safe text/plain POST with actor & token and maps response', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(
        JSON.stringify({
          ok: true,
          result: { ok: true, id: 'PRB-0002' },
          data: {
            spreadsheetName: 'KPM LIVE',
            syncedAt: '27/12/2026 10:05:00',
            perbaikan: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await postToAppsScript(
      VALID_URL,
      'addPerbaikan',
      { noBody: 'KPM107' },
      { email: 'admin@kpm.local', name: 'Admin' },
      'rahasia-123',
      mockFetch
    );

    assert.equal(capturedUrl, VALID_URL);
    assert.equal(capturedInit?.method, 'POST');
    assert.equal(
      (capturedInit?.headers as Record<string, string>)['Content-Type'],
      'text/plain;charset=utf-8'
    );
    const body = JSON.parse(String(capturedInit?.body));
    assert.equal(body.action, 'addPerbaikan');
    assert.equal(body.token, 'rahasia-123');
    assert.equal(body.actor.email, 'admin@kpm.local');
    assert.equal(res.result?.id, 'PRB-0002');
    assert.equal(res.data.spreadsheetTitle, 'KPM LIVE');
  });

  it('gives clear error when Apps Script returns HTML login redirect', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response('<!DOCTYPE html><html><body>Google Sign In</body></html>', {
        status: 200,
      });

    await assert.rejects(
      () => fetchFromAppsScript(VALID_URL, '', mockFetch),
      /Who has access: Anyone/i
    );
  });

  it('surfaces backend ok:false error message clearly', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({ ok: false, error: 'Sync Token tidak valid.' }),
        { status: 200 }
      );

    await assert.rejects(
      () => fetchFromAppsScript(VALID_URL, 'salah', mockFetch),
      /Sync Token tidak valid/
    );
  });
});

describe('generateCodeGs JSON API bridge', () => {
  it('includes doGet syncAll, doPost, checkSyncToken_, and key actions', () => {
    const code = generateCodeGs('TEST_SHEET_ID');
    assert.match(code, /var SPREADSHEET_ID = 'TEST_SHEET_ID'/);
    assert.match(code, /function doGet\(e\)/);
    assert.match(code, /function doPost\(e\)/);
    assert.match(code, /function checkSyncToken_/);
    assert.match(code, /function deleteAccessControl/);
    assert.match(code, /action === 'addPerbaikan'/);
    assert.match(code, /action === 'importBackupJson'/);
    assert.match(code, /action === 'updateKendaraan'/);
    assert.match(code, /action === 'deleteKendaraan'/);
    assert.match(code, /action === 'updateSupir'/);
    assert.match(code, /action === 'deleteSupir'/);
    assert.match(code, /TGL_LAHIR/);
    assert.match(code, /MULAI_BEKERJA/);
    assert.match(code, /FOTO_SIM/);
    assert.match(code, /FOTO_KTP/);
  });
});
