// Categorization engine: merchant rules (user, then seed) → CAL "sector" mapping → default.
// A user's manual categorization always wins and is never overridden.
import { ISSUER_SECTOR_MAP } from './categories.js';
import { normalizeMerchant } from './parse/common.js';

export function categorize(charge, rules) {
  const merchant = normalizeMerchant(charge.merchantRaw);

  // Rules: user rules take precedence (lower priority = stronger), "contains" matching
  for (const rule of rules) {
    if (merchant.includes(normalizeMerchant(rule.pattern))) {
      return { categoryId: rule.categoryId, source: rule.source === 'user' ? 'rule' : 'seed' };
    }
  }

  // Cash withdrawals and transfers by transaction type
  if (charge.type === 'cash') return { categoryId: 'transfers', source: 'type' };
  if (charge.type === 'fee') return { categoryId: 'finance', source: 'type' };

  // Safety net: CAL's sector (present only in some statements, imprecise but better than "other")
  if (charge.issuerCategory && ISSUER_SECTOR_MAP[charge.issuerCategory]) {
    return { categoryId: ISSUER_SECTOR_MAP[charge.issuerCategory], source: 'issuer' };
  }

  return { categoryId: 'other', source: 'default' };
}

export function sortRules(rules) {
  // User rules before seed, and within each group by priority then by pattern length (more specific first)
  return [...rules].sort((a, b) => {
    const ua = a.source === 'user' ? 0 : 1;
    const ub = b.source === 'user' ? 0 : 1;
    if (ua !== ub) return ua - ub;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.pattern.length - a.pattern.length;
  });
}

// Re-categorize all charges that were not manually categorized (after adding a new rule)
export function recategorizeAuto(db) {
  const rules = sortRules(db.rules);
  let changed = 0;
  for (const ch of db.charges) {
    if (ch.categorySource === 'manual') continue;
    const { categoryId, source } = categorize(ch, rules);
    if (ch.categoryId !== categoryId || ch.categorySource !== source) {
      ch.categoryId = categoryId;
      ch.categorySource = source;
      changed++;
    }
  }
  return changed;
}
