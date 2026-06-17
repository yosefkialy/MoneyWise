// Statement import: create/update cards and statements, preserving user edits on re-import.
import { getDb, newId } from './store.js';
import { categorize, sortRules } from './categorize.js';

const CARD_COLORS = ['#0F766E', '#B45309', '#1D4ED8', '#BE185D', '#7C3AED', '#15803D', '#B91C1C', '#0E7490'];

export function importStatements(parsed) {
  const db = getDb();
  const rules = sortRules(db.rules);
  const results = [];

  for (const st of parsed) {
    // Card: identified by issuer + last 4 digits
    let card = db.cards.find((c) => c.issuer === st.issuer && c.last4 === st.last4);
    if (!card) {
      card = {
        id: newId(),
        issuer: st.issuer,
        last4: st.last4,
        name: st.cardName,
        owner: st.owner || null,
        nickname: null,
        color: CARD_COLORS[db.cards.length % CARD_COLORS.length],
      };
      db.cards.push(card);
    } else {
      // Improve details if better ones arrived (e.g. a card name missing from an old file)
      if (st.cardName && (card.name === 'ישראכרט' || !card.name)) card.name = st.cardName;
      if (st.owner && !card.owner) card.owner = st.owner;
    }

    // Statement key: card + month (for an unidentified card, also the total, to avoid merging different statements)
    const stKey = (s) => s.last4 === '0000' ? `${s.month}|${s.declaredTotal}` : s.month;
    let statement = db.statements.find((s) => s.cardId === card.id && stKey(s) === stKey({ ...st, last4: card.last4 }));

    // Preserve user edits from the previous statement by each charge's natural key
    const prevEdits = new Map();
    if (statement) {
      for (const ch of db.charges.filter((c) => c.statementId === statement.id)) {
        prevEdits.set(ch.naturalKey, ch);
      }
      db.charges = db.charges.filter((c) => c.statementId !== statement.id);
    }

    const status = statement ? 'updated' : 'imported';
    if (!statement) {
      statement = { id: newId() };
      db.statements.push(statement);
    }
    Object.assign(statement, {
      cardId: card.id,
      month: st.month,
      billingDate: st.billingDate,
      declaredTotal: st.declaredTotal,
      creditLimit: st.creditLimit ?? null,
      sourceFile: st.sourceFile,
      importedAt: new Date().toISOString(),
      warnings: st.warnings || [],
    });

    let kept = 0;
    for (const raw of st.charges) {
      const prev = prevEdits.get(raw.naturalKey);
      const auto = categorize(raw, rules);
      const charge = {
        id: `${statement.id}:${raw.naturalKey}`,
        statementId: statement.id,
        cardId: card.id,
        month: st.month,
        ...raw,
        categoryId: auto.categoryId,
        categorySource: auto.source,
        merchantClean: null,
        note: null,
        excluded: false,
      };
      if (prev) {
        kept++;
        charge.merchantClean = prev.merchantClean;
        charge.note = prev.note;
        charge.excluded = prev.excluded;
        if (prev.categorySource === 'manual') {
          charge.categoryId = prev.categoryId;
          charge.categorySource = 'manual';
        }
      }
      db.charges.push(charge);
    }

    results.push({
      status,
      statementId: statement.id,
      card: cardLabel(card),
      month: st.month,
      count: st.charges.length,
      total: st.charges.reduce((a, c) => a + (c.amountCharged ?? 0), 0),
      declaredTotal: st.declaredTotal,
      editsKept: kept,
      warnings: st.warnings || [],
    });
  }
  return results;
}

export function cardLabel(card) {
  const base = card.nickname
    || (card.last4 === '0000' ? `${card.name} (לא מזוהה)` : `${card.name} ${card.last4}`);
  return card.owner && !card.nickname ? `${base} · ${card.owner}` : base;
}
