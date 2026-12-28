import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTenureLabel,
  formatDisplayDate,
  getSimExpiryDays,
  isValidDocumentValue,
  toInputDateValue,
} from './driverUtils';

describe('driverUtils date formatting', () => {
  it('converts between DD/MM/YYYY and YYYY-MM-DD', () => {
    assert.equal(toInputDateValue('15/08/1990'), '1990-08-15');
    assert.equal(formatDisplayDate('1990-08-15'), '15/08/1990');
    assert.equal(toInputDateValue(''), '');
    assert.equal(formatDisplayDate(''), '-');
  });

  it('calculates driver tenure label accurately', () => {
    const now = new Date(2026, 11, 27); // 27 Dec 2026
    assert.equal(calculateTenureLabel('27/12/2023', now), '3 thn');
    assert.equal(calculateTenureLabel('15/09/2024', now), '2 thn 3 bln');
    assert.equal(calculateTenureLabel('01/08/2026', now), '4 bln');
    assert.equal(calculateTenureLabel('20/12/2026', now), 'Baru bergabung');
    assert.equal(calculateTenureLabel('', now), '-');
  });

  it('computes SIM expiry days accurately', () => {
    const now = new Date(2026, 11, 27); // 27 Dec 2026
    assert.equal(getSimExpiryDays('27/12/2026', now), 0);
    assert.equal(getSimExpiryDays('2027-01-26', now), 30);
    assert.equal(getSimExpiryDays('17/12/2026', now), -10);
    assert.equal(getSimExpiryDays('', now), null);
  });
});

describe('isValidDocumentValue', () => {
  it('accepts empty, safe inline raster images, https URLs, and lampiran:// refs', () => {
    assert.equal(isValidDocumentValue(''), true);
    assert.equal(isValidDocumentValue('data:image/jpeg;base64,/9j/4AAQ'), true);
    assert.equal(isValidDocumentValue('data:image/png;base64,iVBOR'), true);
    assert.equal(isValidDocumentValue('https://drive.google.com/file/d/abc'), true);
    assert.equal(isValidDocumentValue('lampiran://sim/sim-budi.pdf'), true);
  });

  it('rejects javascript:, data:text/html, and SVG data URLs', () => {
    assert.equal(isValidDocumentValue('javascript:alert(1)'), false);
    assert.equal(isValidDocumentValue('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isValidDocumentValue('data:text/html,<script>x</script>'), false);
  });
});
