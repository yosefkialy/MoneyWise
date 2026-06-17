import { useState } from 'react';
import type { MonthData } from '../types';
import { api } from '../api';
import { fmtDate, hebMonth, money, moneyShort, pctChange } from '../format';

export default function SummaryHero({ data, onChanged }: { data: MonthData; onChanged: () => Promise<void> }) {
  const { totals, prevNet, prevMonth } = data;
  const pct = prevNet ? pctChange(totals.net, prevNet) : null;

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <div className="text-sm text-mute font-medium">סך החיובים ב{hebMonth(data.month)}</div>
          <div className="flex items-end gap-3 mt-1">
            <div className="text-5xl font-extrabold tracking-tight num">{money(totals.net)}</div>
            {pct !== null && (
              <div
                className={`chip mb-2 ${pct > 0 ? 'bg-red-50 text-red-700' : pct < 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-mute'}`}
                title={`${hebMonth(prevMonth)}: ${money(prevNet)}`}
              >
                {pct > 0 ? '▲' : pct < 0 ? '▼' : '•'} {Math.abs(pct)}% מ{hebMonth(prevMonth, false)}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm text-mute">
            <span>{totals.count} חיובים</span>
            {totals.credits < 0 && <span className="text-emerald-700">החזרים: {money(Math.abs(totals.credits))}</span>}
            {totals.fees > 0 && <span>עמלות: {money(totals.fees)}</span>}
            {totals.foreign > 0 && <span>חו"ל: {moneyShort(totals.foreign)}</span>}
            {totals.deferredCount > 0 && <span>{totals.deferredCount} חיובים נדחים</span>}
          </div>
        </div>

        <StatementChips data={data} onChanged={onChanged} />
      </div>
    </section>
  );
}

function StatementChips({ data, onChanged }: { data: MonthData; onChanged: () => Promise<void> }) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <div className="min-w-[260px] max-w-xl">
      <div className="text-xs text-mute font-medium mb-2">דוחות שנטענו לחודש זה</div>
      <div className="grid sm:grid-cols-2 gap-2">
      {data.statements.map((st) => (
        <div key={st.id} className="flex items-center gap-2 rounded-xl border border-line bg-page/60 px-3 py-2 group">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: st.cardColor }} />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{st.cardLabel}</div>
            <div className="text-[11px] text-mute">
              חיוב {fmtDate(st.billingDate)} · {st.count} עסקאות
              {!st.totalsMatch && st.declaredTotal != null && (
                <span className="text-amber-600"> · הדוח הוצהר על {moneyShort(st.declaredTotal)}</span>
              )}
            </div>
          </div>
          <div className="text-sm font-bold num shrink-0">{moneyShort(st.computedTotal)}</div>
          {confirmId === st.id ? (
            <div className="flex items-center gap-1 text-xs">
              <button
                className="text-red-600 font-bold hover:underline"
                onClick={async () => { await api.deleteStatement(st.id); setConfirmId(null); await onChanged(); }}
              >מחיקה</button>
              <button className="text-mute hover:underline" onClick={() => setConfirmId(null)}>ביטול</button>
            </div>
          ) : (
            <button
              title="הסרת הדוח"
              className="opacity-0 group-hover:opacity-100 text-mute hover:text-red-600 transition-opacity px-1"
              onClick={() => setConfirmId(st.id)}
            >✕</button>
          )}
        </div>
      ))}
      </div>
    </div>
  );
}
