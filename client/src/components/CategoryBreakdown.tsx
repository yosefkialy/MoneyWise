import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { Category, Charge, MonthData } from '../types';
import { fmtDate, money, moneyShort } from '../format';

interface Props {
  data: MonthData;
  categories: Record<string, Category>;
  onEditCharge: (c: Charge) => void;
}

export default function CategoryBreakdown({ data, categories, onEditCharge }: Props) {
  const [open, setOpen] = useState<string | null>(null);

  const rows = data.byCategory.filter((c) => c.total !== 0 || c.count > 0);
  const donutData = rows
    .filter((c) => c.total > 0)
    .map((c) => ({
      id: c.categoryId,
      name: categories[c.categoryId]?.name ?? c.categoryId,
      value: c.total,
      color: categories[c.categoryId]?.color ?? '#D1D5DB',
    }));
  const donutTotal = donutData.reduce((a, c) => a + c.value, 0);

  return (
    <section className="card p-5">
      <h2 className="font-bold text-lg">לאן הלך הכסף</h2>

      <div className="flex items-center justify-center my-2" dir="ltr">
        <div className="relative w-[230px] h-[230px]">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={donutData}
                dataKey="value"
                nameKey="name"
                innerRadius={72}
                outerRadius={105}
                paddingAngle={1.5}
                strokeWidth={0}
                startAngle={90}
                endAngle={-270}
              >
                {donutData.map((d) => <Cell key={d.id} fill={d.color} />)}
              </Pie>
              <Tooltip
                content={({ payload }) => {
                  const p = payload?.[0];
                  if (!p) return null;
                  const v = p.value as number;
                  return (
                    <div dir="rtl" className="bg-white rounded-xl shadow-pop border border-line px-3 py-2 text-sm">
                      <div className="font-bold">{p.name}</div>
                      <div className="num">{money(v)} · {Math.round((v / donutTotal) * 100)}%</div>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <div className="text-center" dir="rtl">
              <div className="text-[11px] text-mute">סה"כ</div>
              <div className="text-xl font-extrabold num">{moneyShort(data.totals.net)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="divide-y divide-line/70">
        {rows.map((row) => (
          <CategoryRow
            key={row.categoryId}
            row={row}
            cat={categories[row.categoryId]}
            maxTotal={Math.max(...rows.map((r) => r.total), 1)}
            open={open === row.categoryId}
            onToggle={() => setOpen(open === row.categoryId ? null : row.categoryId)}
            charges={data.charges.filter((c) => c.categoryId === row.categoryId && !c.excluded)}
            onEditCharge={onEditCharge}
          />
        ))}
      </div>
    </section>
  );
}

function TrendBadge({ total, avg3 }: { total: number; avg3: number | null }) {
  if (avg3 === null || avg3 <= 0) return <span className="text-[11px] text-mute w-14 text-center">חדש</span>;
  const pct = Math.round(((total - avg3) / avg3) * 100);
  if (Math.abs(pct) < 8) {
    return <span className="text-[11px] text-mute w-14 text-center" title={`ממוצע 3 חודשים: ${money(avg3)}`}>כרגיל</span>;
  }
  return (
    <span
      className={`text-[11px] font-bold w-14 text-center num ${pct > 0 ? 'text-red-600' : 'text-emerald-600'}`}
      title={`ממוצע 3 חודשים אחרונים: ${money(avg3)}`}
    >
      {pct > 0 ? '▲' : '▼'}{Math.abs(pct)}%
    </span>
  );
}

interface RowProps {
  row: MonthData['byCategory'][number];
  cat?: Category;
  maxTotal: number;
  open: boolean;
  onToggle: () => void;
  charges: Charge[];
  onEditCharge: (c: Charge) => void;
}

function CategoryRow({ row, cat, maxTotal, open, onToggle, charges, onEditCharge }: RowProps) {
  const merchants = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number; charges: Charge[] }>();
    for (const ch of charges) {
      const name = ch.merchantClean || ch.merchantRaw;
      if (!map.has(name)) map.set(name, { name, total: 0, count: 0, charges: [] });
      const m = map.get(name)!;
      m.total += ch.amountCharged ?? 0;
      m.count++;
      m.charges.push(ch);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [charges]);

  return (
    <div>
      <button className="w-full flex items-center gap-3 py-2.5 hover:bg-page/60 rounded-lg px-2 -mx-2 transition-colors" onClick={onToggle}>
        <span className="text-lg w-7 text-center shrink-0">{cat?.icon ?? '🔖'}</span>
        <span className="font-medium text-sm w-36 text-right truncate shrink-0">{cat?.name ?? row.categoryId}</span>
        <TrendBadge total={row.total} avg3={row.avg3} />
        <span className="flex-1 h-2.5 rounded-full bg-page overflow-hidden">
          <span
            className="block h-full rounded-full"
            style={{ width: `${Math.max(2, (Math.max(row.total, 0) / maxTotal) * 100)}%`, background: cat?.color ?? '#D1D5DB' }}
          />
        </span>
        <span className="w-24 text-left font-bold text-sm num shrink-0">{moneyShort(row.total)}</span>
        <span className={`text-mute text-xs transition-transform ${open ? 'rotate-90' : ''}`}>‹</span>
      </button>

      {open && (
        <div className="pb-3 pr-9 space-y-1">
          {merchants.map((m) => (
            <MerchantRow key={m.name} merchant={m} onEditCharge={onEditCharge} />
          ))}
        </div>
      )}
    </div>
  );
}

function MerchantRow({ merchant, onEditCharge }: {
  merchant: { name: string; total: number; count: number; charges: Charge[] };
  onEditCharge: (c: Charge) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-line/70 bg-page/40">
      <button className="w-full flex items-center gap-2 px-3 py-2 text-sm" onClick={() => setOpen(!open)}>
        <span className="flex-1 text-right font-medium truncate">{merchant.name}</span>
        {merchant.count > 1 && <span className="text-xs text-mute shrink-0">{merchant.count} חיובים</span>}
        <span className="font-bold num shrink-0">{moneyShort(merchant.total)}</span>
        <span className={`text-mute text-xs transition-transform ${open ? 'rotate-90' : ''}`}>‹</span>
      </button>
      {open && (
        <div className="border-t border-line/70 divide-y divide-line/50">
          {merchant.charges.map((ch) => (
            <button
              key={ch.id}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-white transition-colors"
              onClick={() => onEditCharge(ch)}
              title="עריכת החיוב"
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: ch.cardColor }} />
              <span className="text-mute num">{fmtDate(ch.txnDate)}</span>
              {ch.instTotal ? <span className="chip bg-indigo-50 text-indigo-700">תשלום {ch.instNo}/{ch.instTotal}</span> : null}
              {ch.foreign && <span className="chip bg-sky-50 text-sky-700">חו"ל</span>}
              <span className="flex-1" />
              <span className={`font-bold num ${(ch.amountCharged ?? 0) < 0 ? 'text-emerald-600' : ''}`}>{money(ch.amountCharged)}</span>
              <span className="text-mute">✎</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
