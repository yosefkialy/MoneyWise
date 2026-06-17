// Parser for CAL statements. Identifying marker in the file: "המסתיים ב-NNNN" (card number).
// Structure: header row → an "עסקאות לחיוב ב-DD/MM/YYYY" billing row → column headers → data rows.
// A single file may contain several billing sections; they are grouped by billing month.
import {
  clean, parseAmount, parseDate, parseInstallments, rowIsEmpty, round2,
} from './common.js';

const TYPE_MAP = {
  'רגילה': 'regular',
  'זיכוי': 'credit',
  'הוראת קבע': 'standing_order',
  'תשלומים': 'installments',
  'שרותים': 'fee',
  'שירותים': 'fee',
  'משיכת מזומן': 'cash',
};

export function looksLikeCal(rows) {
  return rows.slice(0, 8).some((row) =>
    (row || []).some((cell) => /המסתיים ב-?\d{4}/.test(clean(cell))));
}

export function parseCal(rows, filename) {
  const warnings = [];
  let cardName = null;
  let last4 = null;

  for (const row of rows.slice(0, 8)) {
    for (const cell of row || []) {
      const c = clean(cell);
      const m = c.match(/לכרטיס\s+(.+?)\s+המסתיים ב-?(\d{4})/);
      if (m) {
        cardName = m[1].replace(/\s+משולב$/, '').trim();
        last4 = m[2];
        break;
      }
    }
    if (last4) break;
  }
  if (!last4) throw new Error('לא נמצא מספר כרטיס בקובץ כאל');

  // Collect sections: an "עסקאות לחיוב ב-..." row followed by headers and rows
  const sections = [];
  for (let i = 0; i < rows.length; i++) {
    const c0 = clean(rows[i]?.[0]);
    const m = c0.match(/עסקאות לחיוב ב-(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*:\s*([\d,\.]+)\s*₪)?/);
    if (!m) continue;
    const billingDate = `${m[3]}-${String(+m[2]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
    const declaredTotal = m[4] ? parseAmount(m[4]).amount : null;
    sections.push({ billingDate, declaredTotal, headerIdx: i });
  }
  if (!sections.length) throw new Error('לא נמצאה שורת "עסקאות לחיוב" בקובץ כאל');

  const statements = new Map(); // month → statement
  for (const section of sections) {
    // Column-header row — the next row starting with "תאריך" (date)
    let h = section.headerIdx + 1;
    while (h < rows.length && !clean(rows[h]?.[0]).startsWith('תאריך')) h++;
    if (h >= rows.length) { warnings.push('סקציה ללא כותרות עמודות'); continue; }
    const headers = (rows[h] || []).map((c) => clean(c));
    const col = (name) => headers.findIndex((x) => x.includes(name));
    const cols = {
      date: col('תאריך'),
      merchant: col('שם בית עסק'),
      amountOriginal: col('סכום עסקה'),
      amountCharged: col('סכום חיוב'),
      type: col('סוג עסקה'),
      sector: col('ענף'),
      notes: col('הערות'),
    };

    const month = section.billingDate.slice(0, 7);
    if (!statements.has(month)) {
      statements.set(month, {
        issuer: 'cal', cardName, last4, owner: null,
        month, billingDate: section.billingDate,
        declaredTotal: section.declaredTotal, creditLimit: null,
        charges: [], warnings,
      });
    } else if (section.declaredTotal != null) {
      const st = statements.get(month);
      st.declaredTotal = round2((st.declaredTotal ?? 0) + section.declaredTotal);
    }
    const statement = statements.get(month);

    for (let i = h + 1; i < rows.length; i++) {
      const row = rows[i] || [];
      const dateCell = row[cols.date];
      const merchant = clean(row[cols.merchant]);
      if (rowIsEmpty(row)) break;
      const txnDate = parseDate(dateCell);
      if (!txnDate && !merchant) break;
      if (!txnDate) {
        // Bottom text row (legal footer etc.) — end of the section
        if (clean(row[0]) && !merchant) break;
        continue;
      }
      const orig = parseAmount(row[cols.amountOriginal]);
      const charged = parseAmount(row[cols.amountCharged]);
      const typeRaw = clean(row[cols.type]);
      const notes = clean(row[cols.notes]);
      const inst = parseInstallments(notes);
      let type = TYPE_MAP[typeRaw] || 'regular';
      if (inst) type = 'installments';

      statement.charges.push({
        txnDate,
        merchantRaw: clean(merchant),
        amountOriginal: orig.amount,
        currencyOriginal: orig.currency || 'ILS',
        amountCharged: charged.amount, // null = not yet charged in this statement
        currencyCharged: charged.currency || 'ILS',
        type,
        typeRaw,
        issuerCategory: clean(row[cols.sector]) || null,
        notesRaw: notes || null,
        instNo: inst?.instNo ?? null,
        instTotal: inst?.instTotal ?? null,
        voucherNo: null,
        bankChargeDate: null,
        section: 'main',
        foreign: orig.currency && orig.currency !== 'ILS',
      });
    }
  }

  return [...statements.values()];
}
