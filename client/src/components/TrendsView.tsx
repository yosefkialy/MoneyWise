import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { api } from '../api';
import type { Category, TrendsData } from '../types';
import { hebMonth, money, moneyShort } from '../format';

interface Props {
  categories: Record<string, Category>;
  currentMonth: string | null;
  onPickMonth: (m: string) => void;
}

export default function TrendsView({ categories, currentMonth, onPickMonth }: Props) {
  const [data, setData] = useState<TrendsData | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  useEffect(() => {
    api.trends().then(setData);
  }, []);

  const catOrder = useMemo(() => {
    if (!data) return [];
    const totals = new Map<string, number>();
    for (const m of data.months) {
      for (const [cat, v] of Object.entries(m.byCategory)) totals.set(cat, (totals.get(cat) ?? 0) + v);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [data]);

  if (!data) return <div className="text-mute text-sm mt-8 text-center">טוען מגמות…</div>;
  if (data.months.length < 2) {
    return (
      <div className="card p-8 text-center text-mute">
        מגמות יוצגו כשיהיו לפחות שני חודשים של נתונים. העלו דוחות של עוד חודשים 📈
      </div>
    );
  }

  const chartData = data.months.map((m) => ({
    month: m.month,
    label: hebMonth(m.month, false),
    total: m.total,
    ...Object.fromEntries(catOrder.map((c) => [c, m.byCategory[c] ?? 0])),
  }));

  const visibleCats = catOrder.filter((c) => !hidden.has(c));
  const avg = data.months.reduce((a, m) => a + m.total, 0) / data.months.length;

  const toggle = (id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-bold text-lg">חיובים לאורך זמן</h2>
          <div className="text-sm text-mute">ממוצע חודשי: <b className="num">{moneyShort(avg)}</b></div>
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {catOrder.map((id) => {
            const cat = categories[id];
            const off = hidden.has(id);
            return (
              <button
                key={id}
                onClick={() => toggle(id)}
                className={`chip border transition-all ${off ? 'opacity-35' : ''}`}
                style={{ background: off ? 'transparent' : `${cat?.color}1d`, color: off ? '#94A3B8' : cat?.color, borderColor: off ? '#E7E5E0' : `${cat?.color}55` }}
                title={off ? 'הצגה' : 'הסתרה'}
              >
                {cat?.icon} {cat?.name}
              </button>
            );
          })}
        </div>

        <div className="h-[340px] mt-4" dir="ltr">
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 8, left: 8, right: 8 }} onClick={(e) => {
              const m = (e as { activePayload?: { payload?: { month?: string } }[] })?.activePayload?.[0]?.payload?.month;
              if (m) onPickMonth(m);
            }}>
              <CartesianGrid vertical={false} stroke="#EFEDE8" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fontFamily: 'Heebo' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fontFamily: 'Heebo' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}K` : String(v))}
                width={40}
              />
              <Tooltip
                cursor={{ fill: 'rgba(15,118,110,0.06)' }}
                content={({ payload, label }) => {
                  if (!payload?.length) return null;
                  const total = payload.reduce((a, p) => a + ((p.value as number) || 0), 0);
                  return (
                    <div dir="rtl" className="bg-white rounded-xl shadow-pop border border-line px-3.5 py-2.5 text-sm max-w-56">
                      <div className="font-bold mb-1">{label} · <span className="num">{moneyShort(total)}</span></div>
                      {[...payload].reverse().filter((p) => (p.value as number) > 0).map((p) => (
                        <div key={p.dataKey as string} className="flex items-center gap-2 text-xs py-0.5">
                          <i className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                          <span className="flex-1">{categories[p.dataKey as string]?.name}</span>
                          <b className="num">{moneyShort(p.value as number)}</b>
                        </div>
                      ))}
                      <div className="text-[10px] text-mute mt-1">לחיצה תפתח את החודש</div>
                    </div>
                  );
                }}
              />
              {visibleCats.map((id) => (
                <Bar
                  key={id}
                  dataKey={id}
                  stackId="a"
                  fill={categories[id]?.color ?? '#D1D5DB'}
                  radius={id === visibleCats[visibleCats.length - 1] ? [6, 6, 0, 0] : undefined}
                  cursor="pointer"
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card p-5 overflow-x-auto">
        <h2 className="font-bold text-lg mb-3">פירוט לפי קטגוריה וחודש</h2>
        <table className="text-sm min-w-full">
          <thead>
            <tr className="text-xs text-mute border-b border-line">
              <th className="text-right py-2 pl-4 font-medium sticky right-0 bg-white">קטגוריה</th>
              {data.months.map((m) => (
                <th
                  key={m.month}
                  className={`py-2 px-2 font-medium cursor-pointer hover:text-brand whitespace-nowrap ${m.month === currentMonth ? 'text-brand' : ''}`}
                  onClick={() => onPickMonth(m.month)}
                >
                  {hebMonth(m.month, false)} {m.month.slice(2, 4)}׳
                </th>
              ))}
              <th className="py-2 px-2 font-medium">ממוצע</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {catOrder.map((id) => {
              const cat = categories[id];
              const vals = data.months.map((m) => m.byCategory[id] ?? 0);
              const catAvg = vals.reduce((a, b) => a + b, 0) / vals.length;
              const max = Math.max(...vals);
              return (
                <tr key={id}>
                  <td className="py-2 pl-4 sticky right-0 bg-white whitespace-nowrap font-medium">
                    {cat?.icon} {cat?.name}
                  </td>
                  {vals.map((v, i) => (
                    <td
                      key={i}
                      className={`py-2 px-2 text-center num text-xs ${v === 0 ? 'text-line' : v === max && max > 0 ? 'font-bold text-ink' : 'text-mute'}`}
                      title={`${hebMonth(data.months[i].month)}: ${money(v)}`}
                    >
                      {v === 0 ? '·' : moneyShort(v)}
                    </td>
                  ))}
                  <td className="py-2 px-2 text-center num text-xs font-bold border-r border-line/60">{moneyShort(catAvg)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line font-bold">
              <td className="py-2 pl-4 sticky right-0 bg-white">סה"כ</td>
              {data.months.map((m) => (
                <td key={m.month} className="py-2 px-2 text-center num text-xs">{moneyShort(m.total)}</td>
              ))}
              <td className="py-2 px-2 text-center num text-xs border-r border-line/60">{moneyShort(avg)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}
