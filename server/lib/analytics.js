// Total calculations, month-to-month comparisons and insights.
import { round2, normalizeMerchant } from './parse/common.js';
import { cardLabel } from './importer.js';

const included = (ch) => !ch.excluded && ch.amountCharged != null;
const merchantKey = (ch) => normalizeMerchant(ch.merchantClean || ch.merchantRaw);
const merchantName = (ch) => ch.merchantClean || ch.merchantRaw;

export function monthsList(db) {
  const map = new Map();
  for (const ch of db.charges) {
    if (!map.has(ch.month)) map.set(ch.month, { month: ch.month, total: 0, count: 0 });
    const m = map.get(ch.month);
    if (included(ch)) { m.total = round2(m.total + ch.amountCharged); m.count++; }
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

function categoryTotalsFor(db, month) {
  const map = {};
  for (const ch of db.charges) {
    if (ch.month !== month || !included(ch)) continue;
    if (!map[ch.categoryId]) map[ch.categoryId] = { total: 0, count: 0 };
    map[ch.categoryId].total = round2(map[ch.categoryId].total + ch.amountCharged);
    map[ch.categoryId].count++;
  }
  return map;
}

export function monthData(db, month) {
  const months = monthsList(db).map((m) => m.month);
  const idx = months.indexOf(month);
  const prevMonths = idx >= 0 ? months.slice(Math.max(0, idx - 3), idx) : [];
  const prevMonth = prevMonths[prevMonths.length - 1] || null;

  const charges = db.charges.filter((c) => c.month === month);
  const cardsById = Object.fromEntries(db.cards.map((c) => [c.id, c]));

  const statements = db.statements
    .filter((s) => s.month === month)
    .map((s) => {
      const stCharges = charges.filter((c) => c.statementId === s.id);
      const computed = round2(stCharges.filter(included).reduce((a, c) => a + c.amountCharged, 0));
      // The statement's declared total covers only the main section — off-cycle charges are reported separately
      const mainComputed = round2(stCharges.filter((c) => included(c) && c.section === 'main').reduce((a, c) => a + c.amountCharged, 0));
      const card = cardsById[s.cardId];
      return {
        id: s.id,
        cardId: s.cardId,
        cardLabel: card ? cardLabel(card) : '?',
        cardColor: card?.color,
        billingDate: s.billingDate,
        declaredTotal: s.declaredTotal,
        computedTotal: computed,
        count: stCharges.length,
        sourceFile: s.sourceFile,
        warnings: s.warnings || [],
        totalsMatch: s.declaredTotal == null
          || Math.abs(computed - s.declaredTotal) < 1
          || Math.abs(mainComputed - s.declaredTotal) < 1,
      };
    })
    .sort((a, b) => b.computedTotal - a.computedTotal);

  const inc = charges.filter(included);
  const totals = {
    net: round2(inc.reduce((a, c) => a + c.amountCharged, 0)),
    spend: round2(inc.filter((c) => c.amountCharged > 0).reduce((a, c) => a + c.amountCharged, 0)),
    credits: round2(inc.filter((c) => c.amountCharged < 0).reduce((a, c) => a + c.amountCharged, 0)),
    fees: round2(inc.filter((c) => c.type === 'fee').reduce((a, c) => a + c.amountCharged, 0)),
    foreign: round2(inc.filter((c) => c.foreign && c.amountCharged > 0).reduce((a, c) => a + c.amountCharged, 0)),
    deferredCount: charges.filter((c) => !c.excluded && c.amountCharged == null).length,
    count: inc.length,
  };

  // Comparisons to previous months (only months that exist in the data)
  const prevTotalsList = prevMonths.map((m) => categoryTotalsFor(db, m));
  const thisTotals = categoryTotalsFor(db, month);
  const prevTotals = prevMonth ? prevTotalsList[prevTotalsList.length - 1] : null;

  const catIds = new Set([
    ...Object.keys(thisTotals),
    ...prevTotalsList.flatMap((t) => Object.keys(t)),
  ]);
  const byCategory = [...catIds].map((id) => {
    const cur = thisTotals[id] || { total: 0, count: 0 };
    const prev = prevTotals ? (prevTotals[id]?.total ?? 0) : null;
    const avg3 = prevTotalsList.length
      ? round2(prevTotalsList.reduce((a, t) => a + (t[id]?.total ?? 0), 0) / prevTotalsList.length)
      : null;
    return { categoryId: id, total: cur.total, count: cur.count, prevTotal: prev, avg3 };
  }).sort((a, b) => b.total - a.total);

  // Previous month's total for the header comparison
  const prevNet = prevMonth
    ? round2(db.charges.filter((c) => c.month === prevMonth && included(c)).reduce((a, c) => a + c.amountCharged, 0))
    : null;

  const byMerchant = aggregateMerchants(inc);

  return {
    month,
    months: monthsList(db),
    statements,
    charges: charges.map((c) => ({
      ...c,
      cardLabel: cardsById[c.cardId] ? cardLabel(cardsById[c.cardId]) : '?',
      cardColor: cardsById[c.cardId]?.color,
    })).sort((a, b) => (b.txnDate || '').localeCompare(a.txnDate || '')),
    totals,
    prevMonth,
    prevNet,
    byCategory,
    topMerchants: byMerchant.slice(0, 8),
    insights: buildInsights(db, month, { totals, prevNet, prevMonth, byCategory, charges: inc, months, prevMonths }),
    subscriptions: activeSubscriptions(db, month),
    installments: activeInstallments(inc),
  };
}

function aggregateMerchants(charges) {
  const map = new Map();
  for (const ch of charges) {
    const key = merchantKey(ch);
    if (!map.has(key)) map.set(key, { merchant: merchantName(ch), total: 0, count: 0, categoryId: ch.categoryId });
    const m = map.get(key);
    m.total = round2(m.total + ch.amountCharged);
    m.count++;
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

// ===== Insights =====

function buildInsights(db, month, ctx) {
  const insights = [];
  const { totals, prevNet, prevMonth, byCategory, charges } = ctx;

  // 1. Change in the overall total
  if (prevNet != null && prevNet > 0) {
    const delta = totals.net - prevNet;
    const pct = Math.round((delta / prevNet) * 100);
    if (Math.abs(pct) >= 8 && Math.abs(delta) >= 200) {
      insights.push({
        type: pct > 0 ? 'up' : 'down',
        severity: pct > 0 ? 'warn' : 'good',
        title: pct > 0 ? `החודש חויבת ב-${fmtPct(pct)} יותר מהחודש הקודם` : `החודש חויבת ב-${fmtPct(pct)} פחות מהחודש הקודם`,
        body: `${fmtIls(totals.net)} לעומת ${fmtIls(prevNet)} ב${hebMonth(prevMonth)} — הפרש של ${fmtIls(Math.abs(delta))}.`,
      });
    }
  }

  // 2. Spikes/drops in categories vs. the 3-month average
  const spikes = byCategory
    .filter((c) => c.avg3 != null && c.avg3 > 0)
    .map((c) => ({ ...c, delta: round2(c.total - c.avg3), pct: Math.round(((c.total - c.avg3) / c.avg3) * 100) }))
    .filter((c) => Math.abs(c.delta) >= 150 && Math.abs(c.pct) >= 25)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);
  for (const s of spikes) {
    insights.push({
      type: s.delta > 0 ? 'up' : 'down',
      severity: s.delta > 0 ? 'warn' : 'good',
      categoryId: s.categoryId,
      title: s.delta > 0 ? `עלייה של ${fmtPct(s.pct)} מהרגיל` : `ירידה של ${fmtPct(Math.abs(s.pct))} מהרגיל`,
      body: `${fmtIls(s.total)} החודש לעומת ממוצע של ${fmtIls(s.avg3)} בחודשים האחרונים (${s.delta > 0 ? '+' : ''}${fmtIls(s.delta)}).`,
    });
  }

  // 3. Significant new merchants
  const firstSeen = new Map();
  for (const ch of db.charges) {
    const key = merchantKey(ch);
    if (!firstSeen.has(key) || ch.month < firstSeen.get(key)) firstSeen.set(key, ch.month);
  }
  const newMerchants = aggregateMerchants(charges.filter((c) => firstSeen.get(merchantKey(c)) === month))
    .filter((m) => m.total >= 100)
    .slice(0, 4);
  if (newMerchants.length) {
    insights.push({
      type: 'new',
      severity: 'info',
      title: `${newMerchants.length === 1 ? 'בית עסק חדש' : `${newMerchants.length} בתי עסק חדשים`} החודש`,
      body: newMerchants.map((m) => `${m.merchant} (${fmtIls(m.total)})`).join(' · '),
    });
  }

  // 4. Installment plans ending this month
  const ending = charges.filter((c) => c.instTotal > 1 && c.instNo === c.instTotal);
  for (const e of ending.slice(0, 3)) {
    insights.push({
      type: 'done',
      severity: 'good',
      title: `סיימת לשלם על ${merchantName(e)}`,
      body: `תשלום אחרון (${e.instNo}/${e.instTotal}) של ${fmtIls(e.amountCharged)} — מהחודש הבא יתפנו ${fmtIls(e.amountCharged)} בחודש.`,
    });
  }

  // 5. New installment plans starting this month
  const starting = charges.filter((c) => c.instTotal > 1 && c.instNo === 1);
  for (const s of starting.slice(0, 3)) {
    insights.push({
      type: 'new',
      severity: 'info',
      title: `התחלת פריסת תשלומים: ${merchantName(s)}`,
      body: `${fmtIls(s.amountOriginal)} ב-${s.instTotal} תשלומים של כ-${fmtIls(s.amountCharged)} — ילווה אותך עד עוד ${s.instTotal - 1} חודשים.`,
    });
  }

  // 6. Fees
  if (totals.fees >= 25) {
    const feeCharges = charges.filter((c) => c.type === 'fee');
    insights.push({
      type: 'fee',
      severity: 'warn',
      title: `שילמת ${fmtIls(totals.fees)} עמלות ודמי כרטיס החודש`,
      body: `${feeCharges.length} חיובים: ${aggregateMerchants(feeCharges).map((m) => m.merchant).join(', ')}.`,
    });
  }

  // 7. Credits and refunds
  if (totals.credits <= -100) {
    insights.push({
      type: 'refund',
      severity: 'good',
      title: `קיבלת ${fmtIls(Math.abs(totals.credits))} החזרים וזיכויים`,
      body: 'הסכומים קוזזו מסך החיוב החודשי.',
    });
  }

  // 8. Foreign spending
  if (totals.foreign >= 200) {
    insights.push({
      type: 'fx',
      severity: 'info',
      title: `${fmtIls(totals.foreign)} בעסקאות חו"ל ומט"ח`,
      body: 'כולל אתרים בינלאומיים ועסקאות במטבע זר.',
    });
  }

  // 9. The single largest charge
  const biggest = [...charges].filter((c) => c.amountCharged > 0).sort((a, b) => b.amountCharged - a.amountCharged)[0];
  if (biggest && biggest.amountCharged >= 500) {
    insights.push({
      type: 'big',
      severity: 'info',
      title: `החיוב הגדול ביותר: ${merchantName(biggest)}`,
      body: `${fmtIls(biggest.amountCharged)}${biggest.instTotal > 1 ? ` (תשלום ${biggest.instNo}/${biggest.instTotal})` : ''}.`,
      categoryId: biggest.categoryId,
    });
  }

  return insights;
}

// ===== Subscriptions and standing orders =====

function activeSubscriptions(db, month) {
  const groups = new Map();
  for (const ch of db.charges) {
    if (!included(ch) || ch.amountCharged <= 0) continue;
    const key = merchantKey(ch);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ch);
  }
  const subs = [];
  for (const list of groups.values()) {
    const months = [...new Set(list.map((c) => c.month))].sort();
    if (!months.includes(month)) continue;
    const isStanding = list.some((c) => c.type === 'standing_order');
    const amounts = list.map((c) => c.amountCharged);
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const maxDev = Math.max(...amounts.map((a) => Math.abs(a - avg)));
    const stable = avg > 0 && maxDev / avg < 0.25;
    const monthlyOnce = list.length === months.length;
    if (isStanding || (months.length >= 3 && stable && monthlyOnce)) {
      const inMonth = list.filter((c) => c.month === month);
      subs.push({
        merchant: merchantName(inMonth[0]),
        categoryId: inMonth[0].categoryId,
        amount: round2(inMonth.reduce((a, c) => a + c.amountCharged, 0)),
        monthsCount: months.length,
        standing: isStanding,
        yearly: round2(avg * 12),
      });
    }
  }
  return subs.sort((a, b) => b.amount - a.amount);
}

function activeInstallments(charges) {
  return charges
    .filter((c) => c.instTotal > 1)
    .map((c) => ({
      merchant: merchantName(c),
      categoryId: c.categoryId,
      instNo: c.instNo,
      instTotal: c.instTotal,
      perPayment: c.amountCharged,
      totalAmount: c.amountOriginal,
      remaining: c.instTotal - c.instNo,
      remainingAmount: round2((c.instTotal - c.instNo) * (c.amountCharged ?? 0)),
    }))
    .sort((a, b) => b.remainingAmount - a.remainingAmount);
}

// ===== Trends =====

export function trends(db) {
  const months = monthsList(db);
  return months.map(({ month, total }) => {
    const byCat = categoryTotalsFor(db, month);
    return {
      month,
      total,
      byCategory: Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, v.total])),
    };
  });
}

// ===== Formatting =====

const HEB_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

export function hebMonth(month) {
  if (!month) return '';
  const [y, m] = month.split('-').map(Number);
  return `${HEB_MONTHS[m - 1]} ${y}`;
}

function fmtIls(n) {
  return `₪${Math.abs(n) >= 1000 ? n.toLocaleString('he-IL', { maximumFractionDigits: 0 }) : n.toLocaleString('he-IL', { maximumFractionDigits: 1 })}`;
}

function fmtPct(p) {
  return `${Math.abs(p)}%`;
}
