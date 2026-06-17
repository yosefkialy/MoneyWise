const HEB_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

export function hebMonth(month: string | null | undefined, withYear = true): string {
  if (!month) return '';
  const [y, m] = month.split('-').map(Number);
  return withYear ? `${HEB_MONTHS[m - 1]} ${y}` : HEB_MONTHS[m - 1];
}

export function money(n: number | null | undefined, decimals = 2): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('he-IL', {
    style: 'currency',
    currency: 'ILS',
    minimumFractionDigits: Math.abs(n) >= 1000 ? 0 : decimals === 0 ? 0 : 2,
    maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2,
  });
}

export function moneyShort(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 });
}

export function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y.slice(2)}`;
}

export function pctChange(current: number, base: number): number | null {
  if (!base) return null;
  return Math.round(((current - base) / Math.abs(base)) * 100);
}

const CURRENCY_SIGNS: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', ILS: '₪' };

export function foreignAmount(amount: number | null, currency: string): string {
  if (amount === null) return '';
  const sign = CURRENCY_SIGNS[currency] || currency;
  return `${sign}${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export const TYPE_LABELS: Record<string, string> = {
  regular: 'רגילה',
  credit: 'זיכוי',
  standing_order: 'הוראת קבע',
  installments: 'תשלומים',
  fee: 'עמלה',
  cash: 'משיכת מזומן',
  immediate: 'חיוב מיידי',
};

export const SECTION_LABELS: Record<string, string> = {
  main: '',
  off_cycle: 'חיוב מחוץ למועד',
  immediate: 'חיוב מיידי',
};
