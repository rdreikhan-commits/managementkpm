/**
 * Utility helpers for Driver dates, SIM expiry alerts, tenure calculation,
 * and safe document thumbnail checks (SIM / KTP).
 */

export function parseFlexibleDate(raw?: string): Date | null {
  if (!raw) return null;
  const clean = String(raw).trim().split(' ')[0];
  if (!clean) return null;

  // YYYY-MM-DD (native <input type="date">)
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const parts = clean.split(/[/-]/);
  if (parts.length === 3) {
    const [d, m, y] = parts.map(Number);
    if (y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const dt = new Date(y, m - 1, d);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
  }

  return null;
}

export function toInputDateValue(raw?: string): string {
  const dt = parseFlexibleDate(raw);
  if (!dt) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(raw?: string): string {
  const dt = parseFlexibleDate(raw);
  if (!dt) return raw?.trim() || '-';
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

export function calculateTenureLabel(mulaiBekerja?: string, now = new Date()): string {
  const start = parseFlexibleDate(mulaiBekerja);
  if (!start || start.getTime() > now.getTime()) return '-';
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 1) return 'Baru bergabung';
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 0) return `${remMonths} bln`;
  if (remMonths === 0) return `${years} thn`;
  return `${years} thn ${remMonths} bln`;
}

export function getSimExpiryDays(masaBerlakuSim?: string, now = new Date()): number | null {
  const exp = parseFlexibleDate(masaBerlakuSim);
  if (!exp) return null;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfExp = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
  return Math.round((startOfExp - startOfToday) / (1000 * 60 * 60 * 24));
}

export function isInlineSafeImage(url?: string): boolean {
  if (!url) return false;
  return /^data:image\/(png|jpeg|webp);base64,/i.test(url.trim());
}

export function isSafeHttpLink(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidDocumentValue(raw?: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  if (isInlineSafeImage(trimmed)) return true;
  if (isSafeHttpLink(trimmed)) return true;
  if (trimmed.startsWith('lampiran://')) return true;
  return false;
}
