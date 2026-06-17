// Read a file (CSV/XLSX) → rows → detect format → split into statements
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { looksLikeCal, parseCal } from './cal.js';
import { looksLikeIsracard, parseIsracard } from './isracard.js';
import { tinyHash } from './common.js';

function decodeText(buffer) {
  let text = new TextDecoder('utf-8').decode(buffer);
  // If there are many replacement characters — probably old Windows-1255 encoding
  const bad = (text.match(/�/g) || []).length;
  if (bad > 5) {
    try { text = new TextDecoder('windows-1255').decode(buffer); } catch { /* keep utf-8 */ }
  }
  return text.replace(/^﻿/, '');
}

export function bufferToRows(buffer, filename) {
  if (/\.xlsx?$/i.test(filename || '')) {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const rows = [];
    for (const name of wb.SheetNames) {
      const ws = wb.Sheets[name];
      rows.push(...XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }));
    }
    return rows;
  }
  const text = decodeText(buffer);
  const res = Papa.parse(text, { skipEmptyLines: false });
  return res.data;
}

// Parse a single file; returns a list of statements (one per billing month found in the file)
export function parseFile(buffer, filename) {
  const rows = bufferToRows(buffer, filename);
  if (!rows.length) throw new Error('קובץ ריק');

  let statements;
  if (looksLikeCal(rows)) statements = parseCal(rows, filename);
  else if (looksLikeIsracard(rows)) statements = parseIsracard(rows, filename);
  else throw new Error('פורמט הקובץ לא זוהה — לא נראה כדוח כאל או ישראכרט');

  // Natural key for each charge — for dedup and preserving edits on re-import
  for (const st of statements) {
    st.sourceFile = filename || null;
    const seen = new Map();
    for (const ch of st.charges) {
      let key = ch.voucherNo
        ? `v:${ch.voucherNo}`
        : `h:${tinyHash([ch.txnDate, ch.merchantRaw, ch.amountOriginal, ch.amountCharged, ch.instNo].join('|'))}`;
      // Guard against key collisions within the same statement (two identical transactions on the same day)
      const n = seen.get(key) || 0;
      seen.set(key, n + 1);
      if (n > 0) key += `#${n}`;
      ch.naturalKey = key;
    }
  }
  return statements;
}
