// JSON-based data store with atomic writes — enough for thousands of records of personal use.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATEGORIES } from './categories.js';
import { SEED_RULES } from './seedRules.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

function emptyDb() {
  return {
    meta: { version: 1, createdAt: new Date().toISOString() },
    cards: [],
    statements: [],
    charges: [],
    categories: DEFAULT_CATEGORIES,
    rules: SEED_RULES.map((r, i) => ({
      id: `seed-${i}`,
      pattern: r.pattern,
      categoryId: r.categoryId,
      priority: 100 + i,
      source: 'seed',
    })),
  };
}

let db = null;

export function getDb() {
  if (db) return db;
  if (fs.existsSync(DB_PATH)) {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    migrate(db);
  } else {
    db = emptyDb();
    save();
  }
  return db;
}

function migrate(d) {
  // Add new seed categories that don't exist yet (by id)
  const catIds = new Set(d.categories.map((c) => c.id));
  for (const c of DEFAULT_CATEGORIES) if (!catIds.has(c.id)) d.categories.push(c);
  // Seed rules are always refreshed from code; user rules are kept as-is
  const userRules = d.rules.filter((r) => r.source === 'user');
  d.rules = [
    ...userRules,
    ...SEED_RULES.map((r, i) => ({
      id: `seed-${i}`, pattern: r.pattern, categoryId: r.categoryId, priority: 100 + i, source: 'seed',
    })),
  ];
}

export function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

// Backup before import — the 20 most recent backups are kept
export function backup() {
  if (!fs.existsSync(DB_PATH)) return;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, `db-${stamp}.json`));
  const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith('db-')).sort();
  while (files.length > 20) fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
}

export function newId() {
  return crypto.randomUUID();
}
