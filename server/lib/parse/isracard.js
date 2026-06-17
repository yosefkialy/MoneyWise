
// Parser for Isracard statements. Identifying marker: "פירוט עסקאות" + a Hebrew month; card "name - NNNN".
// Sections (by billing timing): "למועד חיוב" (main) / "מחוץ למועד" (off-cycle) / "מיידי" (immediate).
import {
  clean, parseAmount, parseDate, parseInstallments, rowIsEmpty,
  HEBREW_MONTHS, toIso,
} from './common.js';

const SECTION_NAMES = [
  { prefix: 'עסקאות למועד חיוב', id: 'main' },
  { prefix: 'עסקאות בחיוב מחוץ למועד', id: 'off_cycle' },
  { prefix: 'עסקאות בחיוב מיידי', id: 'immediate' },
];

const CURRENCY_MAP = { '₪': 'ILS', '$': 'USD', 'US$': 'USD', '€': 'EUR', '£': 'GBP' };

export function looksLikeIsracard(rows) {
  return rows.slice(0, 6).some((row) =>
    (row || []).some((cell) => clean(cell) === 'פירוט עסקאות'));
}

export function parseIsracard(rows, filename) {
  const warnings = [];

  // Statement month from the "פירוט עסקאות ... <month> <year>" header
  let month = null;
  for (const row of rows.slice(0, 6)) {
    for (const cell of row || []) {
      const m = clean(cell).match(/^(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)\s+(\d{4})$/);
      if (m) { month = `${m[2]}-${String(HEBREW_MONTHS[m[1]]).padStart(2, '0')}`; break; }
    }
    if (month) break;
  }
  if (!month) throw new Error('לא זוהה חודש הדוח בקובץ ישראכרט');

  // Detect card, owner, declared total, billing day and credit limit
  let cardName = null;
  let last4 = null;
  let owner = null;
  let declaredTotal = null;
  let billingDate = null;
  let creditLimit = null;

  for (const row of rows.slice(0, 12)) {
    for (const cell of row || []) {
      const c = clean(cell);
      let m = c.match(/^(.+?)\s*-\s*(\d{4})$/);
      if (m && /[א-ת]/.test(m[1]) && !c.includes('לחיוב')) { cardName = m[1].trim(); last4 = m[2]; }
      m = c.match(/^על שם\s+(.+)$/);
      if (m) owner = m[1].trim();
      m = c.match(/^לחיוב ב-?(\d{1,2})\.(\d{1,2})$/);
      if (m) {
        const [y] = month.split('-').map(Number);
        billingDate = toIso(y, +m[2], +m[1]);
      }
      if (/^₪/.test(c) && declaredTotal === null) declaredTotal = parseAmount(c).amount;
      if (c === 'מסגרת:') {
        const idx = row.indexOf(cell);
        creditLimit = parseAmount(row[idx + 1]).amount;
      }
    }
  }

  // Old files with no card detected — extract from the filename only when it's exactly a card-number pattern
  // ("5301.csv" / "5301_04_2026.csv"), so we don't accidentally grab a year from a free-form name
  if (!last4) {
    const m = (filename || '').match(/^(\d{4})(?:_\d{2}_\d{4})?\.(?:csv|xlsx)$/i);
    if (m) {
      last4 = m[1];
      warnings.push(`מספר הכרטיס זוהה משם הקובץ (${last4}) — לא נמצא בתוך הקובץ`);
    } else {
      last4 = '0000';
      warnings.push('בקובץ אין זיהוי כרטיס — החיובים שויכו ל"כרטיס לא מזוהה"');
    }
  }

  const statement = {
    issuer: 'isracard',
    cardName: cardName || 'ישראכרט',
    last4, owner, month, billingDate, declaredTotal, creditLimit,
    charges: [], warnings,
  };

  // Locate sections and their rows
  for (let i = 0; i < rows.length; i++) {
    const c0 = clean(rows[i]?.[0]);
    const section = SECTION_NAMES.find((s) => c0.startsWith(s.prefix));
    if (!section) continue;

    // Header row — the next row starting with "תאריך רכישה" (purchase date)
    let h = i + 1;
    while (h < rows.length && !clean(rows[h]?.[0]).startsWith('תאריך רכישה')) {
      if (h - i > 3) break; // the "immediate" section usually has no table at all
      h++;
    }
    if (h >= rows.length || !clean(rows[h]?.[0]).startsWith('תאריך רכישה')) continue;

    const headers = (rows[h] || []).map((c) => clean(c));
    const col = (name) => headers.findIndex((x) => x.includes(name));
    const cols = {
      date: col('תאריך רכישה'),
      merchant: col('שם בית עסק'),
      amountOriginal: col('סכום עסקה'),
      currencyOriginal: col('מטבע עסקה'),
      amountCharged: col('סכום חיוב'),
      currencyCharged: col('מטבע חיוב'),
      voucher: col('שובר'),
      details: col('פירוט נוסף'),
      bankDate: col('חיוב בחשבון הבנק'),
    };

    for (let r = h + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      if (rowIsEmpty(row)) break;
      const merchant = clean(row[cols.merchant]);
      if (merchant.includes('סה"כ') || merchant.includes('סה""כ')) continue; // summary row
      const txnDate = parseDate(row[cols.date]);
      if (!txnDate) {
        if (!merchant) break;
        continue;
      }
      const orig = parseAmount(row[cols.amountOriginal]);
      const charged = parseAmount(row[cols.amountCharged]);
      const currOrig = CURRENCY_MAP[clean(row[cols.currencyOriginal])] || orig.currency || 'ILS';
      const currCharged = CURRENCY_MAP[clean(row[cols.currencyCharged])] || charged.currency || 'ILS';
      const details = clean(row[cols.details]);
      const inst = parseInstallments(details);
      const foreign = details.includes('חו"ל') || currOrig !== 'ILS';

      let type = 'regular';
      if (inst) type = 'installments';
      else if (details.includes('הוראת קבע')) type = 'standing_order';
      else if (merchant.includes('דמי כרטיס')) type = 'fee';
      else if ((charged.amount ?? 0) < 0) type = 'credit';
      else if (section.id === 'immediate') type = 'immediate';

      statement.charges.push({
        txnDate,
        merchantRaw: merchant,
        amountOriginal: orig.amount,
        currencyOriginal: currOrig,
        amountCharged: charged.amount,
        currencyCharged: currCharged,
        type,
        typeRaw: details || null,
        issuerCategory: null,
        notesRaw: details || null,
        instNo: inst?.instNo ?? null,
        instTotal: inst?.instTotal ?? null,
        voucherNo: clean(row[cols.voucher]) || null,
        bankChargeDate: cols.bankDate >= 0 ? parseDate(row[cols.bankDate]) : null,
        section: section.id,
        foreign,
      });
    }
  }

  return [statement];
}
