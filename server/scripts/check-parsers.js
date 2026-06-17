// Check the parsers against all real files: node server/scripts/check-parsers.js [dir]
import fs from 'node:fs';
import path from 'node:path';
import { parseFile } from '../lib/parse/index.js';
import { categorize, sortRules } from '../lib/categorize.js';
import { getDb } from '../lib/store.js';

const dir = process.argv[2] || process.env.STATEMENTS_DIR;
if (!dir) {
  console.error('Usage: node server/scripts/check-parsers.js <statements-dir>\n(or set the STATEMENTS_DIR environment variable)');
  process.exit(1);
}
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(csv|xlsx)$/i.test(f) && !f.startsWith('~$')) files.push(p);
  }
}(dir));

const db = getDb();
const rules = sortRules(db.rules);
let ok = 0; let fail = 0; const catCount = {}; let totalCharges = 0; let uncategorized = 0;

for (const file of files.sort()) {
  const rel = path.relative(dir, file);
  try {
    const buf = fs.readFileSync(file);
    const statements = parseFile(buf, path.basename(file));
    for (const st of statements) {
      const sum = st.charges.reduce((a, c) => a + (c.amountCharged ?? 0), 0);
      const diff = st.declaredTotal != null ? Math.abs(sum - st.declaredTotal) : null;
      const mainSum = st.charges.filter((c) => c.section === 'main').reduce((a, c) => a + (c.amountCharged ?? 0), 0);
      const mainDiff = st.declaredTotal != null ? Math.abs(mainSum - st.declaredTotal) : null;
      const match = diff != null && (diff < 0.01 || mainDiff < 0.01) ? '✓' : `Δ=${diff?.toFixed(2)} (sum=${sum.toFixed(2)} declared=${st.declaredTotal})`;
      console.log(`✔ ${rel} → ${st.issuer} ${st.cardName} ${st.last4} | ${st.month} | ${st.charges.length} charges | ${match}${st.warnings.length ? ' | ⚠ ' + st.warnings.join('; ') : ''}`);
      totalCharges += st.charges.length;
      for (const ch of st.charges) {
        const { categoryId } = categorize(ch, rules);
        catCount[categoryId] = (catCount[categoryId] || 0) + 1;
        if (categoryId === 'other') uncategorized++;
      }
    }
    ok++;
  } catch (e) {
    console.log(`✘ ${rel} — ${e.message}`);
    fail++;
  }
}

console.log(`\n=== ${ok} files read, ${fail} failed, ${totalCharges} charges ===`);
console.log('Category distribution:', JSON.stringify(catCount, null, 0));
console.log(`Uncategorized (other): ${uncategorized}/${totalCharges} (${(uncategorized / totalCharges * 100).toFixed(1)}%)`);
