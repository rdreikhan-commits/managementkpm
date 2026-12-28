import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeededPortalData } from '../services/localStore';
import {
  buildPortalWorkbook,
  parseExcelArrayBufferToTabs,
  sanitizeExcelCellValue,
} from './excelExport';
import { SHEET_NAMES } from '../constants/schema';

test('ekspor Excel (.xlsx) menghasilkan 13 tab dan dapat diimpor ulang tanpa kehilangan data', async () => {
  const seeded = buildSeededPortalData({ email: 'admin@kpmtrans.local', name: 'Admin KPM' });
  const wb = buildPortalWorkbook(seeded);

  assert.equal(wb.worksheets.length, 13);
  assert.ok(wb.getWorksheet(SHEET_NAMES.DASHBOARD));
  assert.ok(wb.getWorksheet(SHEET_NAMES.MASTER_KENDARAAN));
  assert.ok(wb.getWorksheet(SHEET_NAMES.DATA_PERBAIKAN));

  const buf = await wb.xlsx.writeBuffer();
  const arrayBuf = buf instanceof ArrayBuffer ? buf : (buf as Uint8Array).buffer.slice(
    (buf as Uint8Array).byteOffset,
    (buf as Uint8Array).byteOffset + (buf as Uint8Array).byteLength
  );

  const parsed = await parseExcelArrayBufferToTabs(arrayBuf as ArrayBuffer);
  assert.ok(parsed.matchedSheets.includes(SHEET_NAMES.MASTER_KENDARAAN));
  assert.ok(parsed.matchedSheets.includes(SHEET_NAMES.MASTER_SUPIR));
  assert.equal(parsed.tabs[SHEET_NAMES.MASTER_KENDARAAN].length, seeded.kendaraan.length);
  assert.equal(parsed.tabs[SHEET_NAMES.MASTER_SUPIR].length, seeded.supir.length);
  assert.equal(parsed.tabs[SHEET_NAMES.DATA_PERBAIKAN].length, seeded.perbaikan.length);
});

test('sanitizeExcelCellValue menetralisasi formula berbahaya pada sel teks', () => {
  assert.equal(sanitizeExcelCellValue('=1+1'), "'=1+1");
  assert.equal(sanitizeExcelCellValue('-2+3'), "'-2+3");
  assert.equal(sanitizeExcelCellValue(250000), 250000);
});
