import type { Category, Insight } from '../types';

const SEVERITY_STYLES: Record<Insight['severity'], string> = {
  warn: 'border-amber-200 bg-amber-50/60',
  good: 'border-emerald-200 bg-emerald-50/60',
  info: 'border-line bg-page/50',
};

const TYPE_ICONS: Record<string, string> = {
  up: '📈',
  down: '📉',
  new: '✨',
  done: '🎉',
  fee: '🏦',
  refund: '↩️',
  fx: '🌍',
  big: '💎',
};

export default function InsightsPanel({ insights, categories }: {
  insights: Insight[];
  categories: Record<string, Category>;
}) {
  return (
    <section className="card p-5">
      <h2 className="font-bold text-lg mb-3">תובנות החודש</h2>
      {insights.length === 0 && (
        <div className="text-sm text-mute">אין תובנות מיוחדות החודש — הכול נראה רגיל 👌</div>
      )}
      <div className="space-y-2.5">
        {insights.map((ins, i) => {
          const cat = ins.categoryId ? categories[ins.categoryId] : null;
          return (
            <div key={i} className={`rounded-xl border px-3.5 py-2.5 ${SEVERITY_STYLES[ins.severity]}`}>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span>{TYPE_ICONS[ins.type] ?? '💡'}</span>
                {cat && <span className="chip" style={{ background: `${cat.color}22`, color: cat.color }}>{cat.icon} {cat.name}</span>}
                <span className="flex-1">{ins.title}</span>
              </div>
              <div className="text-xs text-mute mt-1 leading-relaxed">{ins.body}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
