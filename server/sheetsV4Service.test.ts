import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedSheetName,
  isValidSpreadsheetId,
  loadServiceAccountCredentials,
  resolveSpreadsheetId,
  sanitizeSpreadsheetCell,
} from './sheetsV4Service';

test('validasi Spreadsheet ID menerima ID valid dan menolak input berbahaya', () => {
  assert.equal(isValidSpreadsheetId('1evDQNTLGZUycEMPzZY03GIsXrY8w53FBo3uPiiROrFQ'), true);
  assert.equal(isValidSpreadsheetId('../../../etc/passwd'), false);
  assert.equal(isValidSpreadsheetId('short'), false);
  assert.equal(
    resolveSpreadsheetId('https://docs.google.com/spreadsheets/d/1evDQNTLGZUycEMPzZY03GIsXrY8w53FBo3uPiiROrFQ/edit#gid=0'),
    '1evDQNTLGZUycEMPzZY03GIsXrY8w53FBo3uPiiROrFQ'
  );
});

test('allowlist nama tab menolak tab di luar skema resmi KPM Trans', () => {
  assert.equal(isAllowedSheetName('DATA_PERBAIKAN'), true);
  assert.equal(isAllowedSheetName('master_kendaraan'), true);
  assert.equal(isAllowedSheetName('TAB_ASING_LAIN'), false);
});

test('sanitizeSpreadsheetCell menetralisasi formula injection tetapi menjaga angka', () => {
  assert.equal(sanitizeSpreadsheetCell('=CMD("calc")'), "'=CMD(\"calc\")");
  assert.equal(sanitizeSpreadsheetCell('+SUM(A1:A5)'), "'+SUM(A1:A5)");
  assert.equal(sanitizeSpreadsheetCell('@HYPERLINK("http://x")'), "'@HYPERLINK(\"http://x\")");
  assert.equal(sanitizeSpreadsheetCell(150000), 150000);
  assert.equal(sanitizeSpreadsheetCell('KPM107'), 'KPM107');
});

test('loadServiceAccountCredentials memparsing JSON mentah dan Base64 dari env secara aman', () => {
  const sampleJson = JSON.stringify({
    client_email: 'sync-bot@kpm-project.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\\nMOCKKEY\\n-----END PRIVATE KEY-----\\n',
  });
  const fromRaw = loadServiceAccountCredentials({ GOOGLE_SERVICE_ACCOUNT_JSON: sampleJson });
  assert.equal(fromRaw.credentials?.client_email, 'sync-bot@kpm-project.iam.gserviceaccount.com');
  assert.equal(fromRaw.credentials?.source, 'json');
  assert.ok(fromRaw.credentials?.private_key.includes('\nMOCKKEY\n'));

  const b64 = Buffer.from(sampleJson, 'utf8').toString('base64');
  const fromB64 = loadServiceAccountCredentials({ GOOGLE_SERVICE_ACCOUNT_JSON: b64 });
  assert.equal(fromB64.credentials?.client_email, 'sync-bot@kpm-project.iam.gserviceaccount.com');

  const empty = loadServiceAccountCredentials({});
  assert.equal(empty.credentials, null);
});
