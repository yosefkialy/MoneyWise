// Shared helpers for both parsers

// Strip invisible bidirectional control characters that come from the files (RLE, PDF, LRM, etc.)
export function stripBidi(s) {
  return String(s ?? '').replace(/[‎‏‪-‮⁦-⁩﻿]/g, '');
}

export function clean(s) {
  return stripBidi(s).replace(/\s+/g, ' ').trim();
}

export function normalizeMerchant(s) {
  return clean(s).toUpperCase();
}

const CURRENCY_PATTERNS = [
  ['US$', 'USD'], ['USD', 'USD'], ['$', 'USD'],
  ['₪', 'ILS'], ['NIS', 'ILS'], ['ש"ח', 'ILS'],
  ['€', 'EUR'], ['EUR', 'EUR'],
  ['£', 'GBP'], ['GBP', 'GBP'],
  ['CHF', 'CHF'], ['JPY', 'JPY'],
];

export function detectCurrency(s) {
  const str = String(s ?? '');
  for (const [sym, code] of CURRENCY_PATTERNS) if (str.includes(sym)) return code;
  return null;
}

// "−₪ 8.38" / "₪ 2,251.20" / "US$ 1.00" / "-126.56" / 17.9 → { amount, currency }
export function parseAmount(cell) {
  if (cell === null || cell === undefined || cell === '') return { amount: null, currency: null };
  if (typeof cell === 'number') return { amount: round2(cell), currency: null };
  const raw = stripBidi(cell).trim();
  if (!raw) return { amount: null, currency: null };
  const currency = detectCurrency(raw);
  const negative = /[-−–]/.test(raw);
  const numeric = raw.replace(/[^\d.]/g, '');
  if (!numeric) return { amount: null, currency };
  let amount = parseFloat(numeric);
  if (Number.isNaN(amount)) return { amount: null, currency };
  if (negative) amount = -amount;
  return { amount: round2(amount), currency };
}

export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Dates in all the formats observed in the real files
export function parseDate(cell) {
  if (cell === null || cell === undefined || cell === '') return null;
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) return toIso(cell.getFullYear(), cell.getMonth() + 1, cell.getDate());
  if (typeof cell === 'number') {
    // Excel serial date
    if (cell > 20000 && cell < 60000) {
      const d = new Date(Math.round((cell - 25569) * 86400 * 1000));
      return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    return null;
  }
  const s = stripBidi(cell).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); // "2026-03-25 00:00:00"
  if (m) return toIso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); // "30/10/25" / "15/1/2025"
  if (m) return toIso(fixYear(+m[3]), +m[2], +m[1]);
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/); // "31.03.26"
  if (m) return toIso(fixYear(+m[3]), +m[2], +m[1]);
  return null;
}

function fixYear(y) {
  return y < 100 ? 2000 + y : y;
}

export function toIso(y, mo, d) {
  if (!y || !mo || !d || mo > 12 || d > 31) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const HEBREW_MONTHS = {
  'ינואר': 1, 'פברואר': 2, 'מרץ': 3, 'מרס': 3, 'אפריל': 4, 'מאי': 5, 'יוני': 6,
  'יולי': 7, 'אוגוסט': 8, 'ספטמבר': 9, 'אוקטובר': 10, 'נובמבר': 11, 'דצמבר': 12,
};

// Installment note like "תשלום 4 מתוך 14" → { instNo: 4, instTotal: 14 }
export function parseInstallments(text) {
  const m = clean(text).match(/תשלום\s+(\d+)\s+מתוך\s+(\d+)/);
  return m ? { instNo: +m[1], instTotal: +m[2] } : null;
}

// Short, stable hash for a charge's natural key
export function tinyHash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function rowIsEmpty(row) {
  return !row || row.every((c) => clean(c) === '');
}
