import type { Category, MonthData } from '../types';
import { money, moneyShort } from '../format';

export default function SubsInstallments({ data, categories }: {
  data: MonthData;
  categories: Record<string, Category>;
}) {
  const { subscriptions, installments } = data;
  if (!subscriptions.length && !installments.length) return null;

  return (
    <>
      {subscriptions.length > 0 && (
        <section className="card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold text-lg">מנויים והוראות קבע</h2>
            <div className="text-xs text-mute">
              סה"כ <b className="num">{moneyShort(subscriptions.reduce((a, s) => a + s.amount, 0))}</b> בחודש
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            {subscriptions.map((s) => {
              const cat = categories[s.categoryId];
              return (
                <div key={s.merchant} className="flex items-center gap-2 text-sm">
                  <span title={cat?.name}>{cat?.icon}</span>
                  <span className="flex-1 truncate font-medium">{s.merchant}</span>
                  {s.standing && <span className="chip bg-violet-50 text-violet-700">הו"ק</span>}
                  <span className="text-[11px] text-mute" title="בכמה חודשים הופיע">{s.monthsCount} ח'</span>
                  <span className="font-bold num">{money(s.amount)}</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-mute mt-3 border-t border-line pt-2">
            שווה בדיקה: המנויים האלה מצטברים לכ־<b className="num">{moneyShort(subscriptions.reduce((a, s) => a + s.yearly, 0))}</b> בשנה.
          </div>
        </section>
      )}

      {installments.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold text-lg">עסקאות בתשלומים</h2>
          <div className="mt-3 space-y-2.5">
            {installments.map((inst, i) => {
              const cat = categories[inst.categoryId];
              const progress = inst.instNo / inst.instTotal;
              return (
                <div key={i}>
                  <div className="flex items-center gap-2 text-sm">
                    <span title={cat?.name}>{cat?.icon}</span>
                    <span className="flex-1 truncate font-medium">{inst.merchant}</span>
                    <span className="text-xs text-mute num">{inst.instNo}/{inst.instTotal}</span>
                    <span className="font-bold num">{money(inst.perPayment)}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 rounded-full bg-page overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${progress * 100}%` }} />
                    </div>
                    <span className="text-[11px] text-mute num shrink-0">
                      {inst.remaining > 0 ? `נותרו ${moneyShort(inst.remainingAmount)}` : 'תשלום אחרון 🎉'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
