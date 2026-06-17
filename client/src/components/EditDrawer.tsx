import { useEffect, useState } from 'react';
import type { Category, Charge } from '../types';
import { api } from '../api';
import { fmtDate, foreignAmount, money, SECTION_LABELS, TYPE_LABELS } from '../format';

interface Props {
  charge: Charge;
  categories: Record<string, Category>;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export default function EditDrawer({ charge, categories, onClose, onSaved }: Props) {
  const [categoryId, setCategoryId] = useState(charge.categoryId);
  const [merchantClean, setMerchantClean] = useState(charge.merchantClean ?? '');
  const [note, setNote] = useState(charge.note ?? '');
  const [excluded, setExcluded] = useState(charge.excluded);
  const [applyToMerchant, setApplyToMerchant] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryChanged = categoryId !== charge.categoryId;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.updateCharge(charge.id, {
        categoryId,
        merchantClean: merchantClean.trim() || null,
        note: note.trim() || null,
        excluded,
        applyToMerchant: categoryChanged && applyToMerchant,
      });
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-pop w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-xl">{charge.merchantClean || charge.merchantRaw}</h3>
            {charge.merchantClean && <div className="text-xs text-mute mt-0.5">שם מקורי: {charge.merchantRaw}</div>}
          </div>
          <div className={`text-2xl font-extrabold num shrink-0 ${(charge.amountCharged ?? 0) < 0 ? 'text-emerald-600' : ''}`}>
            {money(charge.amountCharged)}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute border-b border-line pb-3">
          <span>עסקה: <b className="num">{fmtDate(charge.txnDate)}</b></span>
          <span>כרטיס: {charge.cardLabel}</span>
          <span>סוג: {TYPE_LABELS[charge.type] ?? charge.type}</span>
          {charge.instTotal ? <span>תשלום <b className="num">{charge.instNo}/{charge.instTotal}</b></span> : null}
          {charge.foreign && charge.currencyOriginal !== 'ILS' && charge.amountOriginal != null && (
            <span>סכום מקורי: <b className="num">{foreignAmount(charge.amountOriginal, charge.currencyOriginal)}</b></span>
          )}
          {charge.section !== 'main' && <span className="text-orange-600">{SECTION_LABELS[charge.section]}</span>}
          {charge.bankChargeDate && <span>ירד מהבנק: <b className="num">{fmtDate(charge.bankChargeDate)}</b></span>}
          {charge.issuerCategory && <span>סיווג חברת האשראי: {charge.issuerCategory}</span>}
          {charge.voucherNo && <span>שובר: <b className="num">{charge.voucherNo}</b></span>}
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1.5">קטגוריה</label>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(categories).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryId(cat.id)}
                  className="chip !px-2.5 !py-1.5 border transition-all"
                  style={categoryId === cat.id
                    ? { background: cat.color, color: '#fff', borderColor: cat.color }
                    : { background: `${cat.color}10`, color: '#475569', borderColor: '#E7E5E0' }}
                >
                  {cat.icon} {cat.name}
                </button>
              ))}
            </div>
            {categoryChanged && (
              <label className="flex items-center gap-2 mt-2.5 text-sm cursor-pointer select-none">
                <input type="checkbox" className="accent-brand w-4 h-4" checked={applyToMerchant} onChange={(e) => setApplyToMerchant(e.target.checked)} />
                החל אוטומטית על כל החיובים מ"{charge.merchantRaw}" — גם בעתיד
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">שם מותאם אישית</label>
              <input className="input" placeholder={charge.merchantRaw} value={merchantClean} onChange={(e) => setMerchantClean(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">הערה</label>
              <input className="input" placeholder="למשל: מתנה לאמא" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" className="accent-brand w-4 h-4" checked={excluded} onChange={(e) => setExcluded(e.target.checked)} />
            לא לכלול בסיכומים ובתובנות (למשל: הוצאה חריגה חד-פעמית)
          </label>
        </div>

        {error && <div className="mt-3 text-sm text-red-600">{error}</div>}

        <div className="mt-5 flex gap-2 justify-end">
          <button className="btn-ghost" onClick={onClose}>ביטול</button>
          <button className="btn-primary min-w-24 justify-center" onClick={save} disabled={saving}>
            {saving ? 'שומר…' : 'שמירה'}
          </button>
        </div>
      </div>
    </div>
  );
}
