import type { Bootstrap, MonthData, TrendsData, ImportResult, MonthSummary, Card, Charge } from './types';

async function http<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `שגיאת שרת (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  bootstrap: () => http<Bootstrap>('/api/bootstrap'),
  month: (month: string) => http<MonthData>(`/api/months/${month}`),
  trends: () => http<TrendsData>('/api/trends'),

  import: (files: File[]) => {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return http<{ results: ImportResult[]; months: MonthSummary[]; cards: Card[] }>(
      '/api/import',
      { method: 'POST', body: fd },
    );
  },

  updateCharge: (id: string, patch: Partial<Pick<Charge, 'categoryId' | 'merchantClean' | 'note' | 'excluded'>> & { applyToMerchant?: boolean }) =>
    http<{ ok: boolean; charge: Charge }>(`/api/charges/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  updateCard: (id: string, patch: { nickname?: string | null; color?: string }) =>
    http<{ ok: boolean; card: Card }>(`/api/cards/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  deleteStatement: (id: string) =>
    http<{ ok: boolean; months: MonthSummary[] }>(`/api/statements/${id}`, { method: 'DELETE' }),
};
