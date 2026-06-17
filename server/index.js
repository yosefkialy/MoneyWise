import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDb, save, backup, newId } from './lib/store.js';
import { parseFile } from './lib/parse/index.js';
import { importStatements } from './lib/importer.js';
import { monthData, monthsList, trends } from './lib/analytics.js';
import { recategorizeAuto } from './lib/categorize.js';
import { normalizeMerchant } from './lib/parse/common.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5917;

const app = express();
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 120 } });

// ----- Bootstrap data -----
app.get('/api/bootstrap', (req, res) => {
  const db = getDb();
  res.json({
    categories: db.categories,
    cards: db.cards,
    months: monthsList(db),
    rulesCount: db.rules.filter((r) => r.source === 'user').length,
  });
});

// ----- File import -----
app.post('/api/import', upload.array('files', 120), (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: 'לא הועלו קבצים' });
  backup();
  const results = [];
  for (const f of files) {
    const filename = Buffer.from(f.originalname, 'latin1').toString('utf8'); // multer encodes non-ASCII names as latin1
    try {
      const statements = parseFile(f.buffer, filename);
      const imported = importStatements(statements);
      results.push(...imported.map((r) => ({ file: filename, ...r })));
    } catch (e) {
      results.push({ file: filename, status: 'error', error: e.message });
    }
  }
  save();
  const db = getDb();
  res.json({ results, months: monthsList(db), cards: db.cards });
});

// ----- Month data -----
app.get('/api/months/:month', (req, res) => {
  const db = getDb();
  res.json(monthData(db, req.params.month));
});

// ----- Trends -----
app.get('/api/trends', (req, res) => {
  const db = getDb();
  res.json({ months: trends(db), categories: db.categories });
});

// ----- Charge editing -----
app.patch('/api/charges/:id', (req, res) => {
  const db = getDb();
  const ch = db.charges.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'חיוב לא נמצא' });
  const { categoryId, merchantClean, note, excluded, applyToMerchant } = req.body;

  if (merchantClean !== undefined) ch.merchantClean = merchantClean?.trim() || null;
  if (note !== undefined) ch.note = note?.trim() || null;
  if (excluded !== undefined) ch.excluded = !!excluded;

  if (categoryId !== undefined && categoryId !== ch.categoryId) {
    ch.categoryId = categoryId;
    ch.categorySource = 'manual';
  }

  // "Apply to all charges from this merchant" — creates a user rule and re-categorizes everything not manually edited
  if (applyToMerchant && categoryId) {
    const pattern = normalizeMerchant(ch.merchantRaw);
    const existing = db.rules.find((r) => r.source === 'user' && normalizeMerchant(r.pattern) === pattern);
    if (existing) existing.categoryId = categoryId;
    else db.rules.push({ id: newId(), pattern, categoryId, priority: 0, source: 'user' });
    // Apply also to charges from the same merchant categorized manually in this action? No — only automatic ones
    for (const other of db.charges) {
      if (other.id !== ch.id && other.categorySource !== 'manual'
        && normalizeMerchant(other.merchantClean || other.merchantRaw).includes(pattern)) {
        other.categoryId = categoryId;
        other.categorySource = 'rule';
      }
    }
  }

  save();
  res.json({ ok: true, charge: ch });
});

// ----- Rules -----
app.get('/api/rules', (req, res) => {
  const db = getDb();
  res.json(db.rules.filter((r) => r.source === 'user'));
});

app.delete('/api/rules/:id', (req, res) => {
  const db = getDb();
  const idx = db.rules.findIndex((r) => r.id === req.params.id && r.source === 'user');
  if (idx < 0) return res.status(404).json({ error: 'כלל לא נמצא' });
  db.rules.splice(idx, 1);
  recategorizeAuto(db);
  save();
  res.json({ ok: true });
});

// ----- Cards -----
app.patch('/api/cards/:id', (req, res) => {
  const db = getDb();
  const card = db.cards.find((c) => c.id === req.params.id);
  if (!card) return res.status(404).json({ error: 'כרטיס לא נמצא' });
  const { nickname, color } = req.body;
  if (nickname !== undefined) card.nickname = nickname?.trim() || null;
  if (color !== undefined) card.color = color;
  save();
  res.json({ ok: true, card });
});

// ----- Statement deletion -----
app.delete('/api/statements/:id', (req, res) => {
  const db = getDb();
  const idx = db.statements.findIndex((s) => s.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'דוח לא נמצא' });
  backup();
  db.statements.splice(idx, 1);
  db.charges = db.charges.filter((c) => c.statementId !== req.params.id);
  save();
  res.json({ ok: true, months: monthsList(db) });
});

// ----- Serving the built client -----
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Always return errors as JSON (including multer's)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'שגיאה לא צפויה' });
});

app.listen(PORT, () => {
  console.log(`MoneyWise פועל על http://localhost:${PORT}`);
});
