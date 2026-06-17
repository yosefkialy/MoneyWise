import { useMemo, useState } from 'react';
import type { Category, Charge, MonthData } from '../types';
import { fmtDate, foreignAmount, money, SECTION_LABELS, TYPE_LABELS } from '../format';

interface Props {
  data: MonthData;
  categories: Record<string, Category>;
  onEditCharge: (c: Charge) => void;
}

type SortKey = 'date' | 'amount' | 'merchant';

export default function ChargesExplorer({ data, categories, onEditCharge }: Props) {
  const [q, setQ] = useState('');
  const [cardId, setCardId] = useState('');
  const [catId, setCatId] = useState('');
  const [sort, setSort] = useState<SortKey>('date');
  const [desc, setDesc] = useState(true);

  const cards = useMemo(() => {
    const seen = new Map<string, { id: string; label: string; color?: string }>();
    for (const ch of data.charges) if (!seen.has(ch.cardId)) seen.set(ch.cardId, { id: ch.cardId, label: ch.cardLabel, color: ch.cardColor });
    return [...seen.values()];
  }, [data.charges]);

  const filtered = useMemo(() => {
    const norm = q.trim().toLowerCase();
    let list = data.charges.filter((ch) => {
      if (cardId && ch.cardId !== cardId) return false;
      if (catId && ch.categoryId !== catId) return false;
      if (norm) {
        const hay = `${ch.merchantClean ?? ''} ${ch.merchantRaw} ${ch.note ?? ''}`.toLowerCase();
        if (!hay.includes(norm)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      let r = 0;
      if (sort === 'date') r = (a.txnDate ?? '').localeCompare(b.txnDate ?? '');
      else if (sort === 'amount') r = (a.amountCharged ?? 0) - (b.amountCharged ?? 0);
      else r = (a.merchantClean || a.merchantRaw).localeCompare(b.merchantClean || b.merchantRaw, 'he');
      return desc ? -r : r;
    });
    return list;
  }, [data.charges, q, cardId, catId, sort, desc]);

  const sum = filtered.filter((c) => !c.excluded && c.amountCharged != null).reduce((a, c) => a + c.amountCharged!, 0);

  const setSortKey = (k: SortKey) => {
    if (sort === k) setDesc(!desc);
    else { setSort(k); setDesc(true); }
  };

  const arrow = (k: SortKey) => sort === k ? (desc ? ' ↓' : ' ↑') : '';

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <h2 className="font-bold text-lg">כל החיובים</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input !w-52"
            placeholder="חיפוש בית עסק…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="input !w-auto" value={cardId} onChange={(e) => setCardId(e.target.value)}>
            <option value="">כל הכרטיסים</option>
            {cards.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select className="input !w-auto" value={catId} onChange={(e) => setCatId(e.target.value)}>
            <option value="">כל הקטגוריות</option>
            {Object.values(categories).map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto -mx-5 px-5">
        <table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="text-xs text-mute border-b border-line">
              <Th onClick={() => setSortKey('date')} className="w-20">תאריך{arrow('date')}</Th>
              <Th onClick={() => setSortKey('merchant')}>בית עסק{arrow('merchant')}</Th>
              <Th className="w-36">קטגוריה</Th>
              <Th className="w-28">כרטיס</Th>
              <Th className="w-24">פרטים</Th>
              <Th onClick={() => setSortKey('amount')} className="w-24 text-left">סכום{arrow('amount')}</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {filtered.map((ch) => {
              const cat = categories[ch.categoryId];
              return (
                <tr
                  key={ch.id}
                  className={`hover:bg-page/70 cursor-pointer transition-colors ${ch.excluded ? 'opacity-40' : ''}`}
                  onClick={() => onEditCharge(ch)}
                  title="לחיצה לעריכה"
                >
                  <td className="py-2 text-mute num text-xs">{fmtDate(ch.txnDate)}</td>
                  <td className="py-2">
                    <div className="font-medium flex items-center gap-1.5">
                      {ch.merchantClean || ch.merchantRaw}
                      {ch.categorySource === 'manual' && <span title="סווג ידנית" className="text-[10px]">✋</span>}
                    </div>
                    {ch.note && <div className="text-[11px] text-mute">{ch.note}</div>}
                  </td>
                  <td className="py-2">
                    {cat && (
                      <span className="chip" style={{ background: `${cat.color}1d`, color: cat.color }}>
                        {cat.icon} {cat.name}
                      </span>
                    )}
                  </td>
                  <td className="py-2">
                    <span className="flex items-center gap-1.5 text-xs text-mute">
                      <i className="w-2 h-2 rounded-full inline-block shrink-0" style={{ background: ch.cardColor }} />
                      <span className="truncate max-w-[90px]">{ch.cardLabel}</span>
                    </span>
                  </td>
                  <td className="py-2">
                    <div className="flex flex-wrap gap-1">
                      {ch.instTotal ? <span className="chip bg-indigo-50 text-indigo-700">{ch.instNo}/{ch.instTotal}</span> : null}
                      {ch.foreign && ch.amountOriginal != null && ch.currencyOriginal !== 'ILS' && (
                        <span className="chip bg-sky-50 text-sky-700 num">{foreignAmount(ch.amountOriginal, ch.currencyOriginal)}</span>
                      )}
                      {ch.section !== 'main' && <span className="chip bg-orange-50 text-orange-700">{SECTION_LABELS[ch.section]}</span>}
                      {ch.type === 'standing_order' && <span className="chip bg-violet-50 text-violet-700">הו"ק</span>}
                      {ch.type === 'fee' && <span className="chip bg-amber-50 text-amber-700">עמלה</span>}
                      {ch.amountCharged == null && <span className="chip bg-gray-100 text-mute">טרם חויב</span>}
                      {ch.excluded && <span className="chip bg-gray-100 text-mute">לא נכלל</span>}
                    </div>
                  </td>
                  <td className={`py-2 text-left font-bold num ${(ch.amountCharged ?? 0) < 0 ? 'text-emerald-600' : ''}`}>
                    {money(ch.amountCharged)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line text-sm">
              <td colSpan={5} className="py-2 text-mute">{filtered.length} חיובים{q || cardId || catId ? ' (מסונן)' : ''}</td>
              <td className="py-2 text-left font-extrabold num">{money(sum)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function Th({ children, onClick, className = '' }: { children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <th
      className={`py-2 text-right font-medium ${onClick ? 'cursor-pointer hover:text-ink select-none' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </th>
  );
}
