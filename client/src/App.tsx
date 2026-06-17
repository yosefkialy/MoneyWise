import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { Bootstrap, MonthData } from './types';
import TopBar from './components/TopBar';
import Dashboard from './components/Dashboard';
import TrendsView from './components/TrendsView';
import UploadModal from './components/UploadModal';
import EmptyState from './components/EmptyState';

export default function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [data, setData] = useState<MonthData | null>(null);
  const [view, setView] = useState<'month' | 'trends'>('month');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(
    () => Object.fromEntries((boot?.categories ?? []).map((c) => [c.id, c])),
    [boot],
  );

  const refreshBoot = useCallback(async () => {
    const b = await api.bootstrap();
    setBoot(b);
    return b;
  }, []);

  useEffect(() => {
    refreshBoot()
      .then((b) => {
        if (b.months.length) setMonth(b.months[b.months.length - 1].month);
      })
      .catch((e) => setError(e.message));
  }, [refreshBoot]);

  const loadMonth = useCallback(async (m: string) => {
    setLoading(true);
    try {
      setData(await api.month(m));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (month) loadMonth(month);
  }, [month, loadMonth]);

  // Refresh the month's data after an edit — without losing scroll position
  const refreshMonth = useCallback(async () => {
    if (month) setData(await api.month(month));
    refreshBoot();
  }, [month, refreshBoot]);

  const onImported = useCallback(async (latestMonth: string | null) => {
    const b = await refreshBoot();
    const target = latestMonth ?? (b.months.length ? b.months[b.months.length - 1].month : null);
    if (target) {
      if (target === month) await loadMonth(target);
      else setMonth(target);
      setView('month');
    }
  }, [month, refreshBoot, loadMonth]);

  if (!boot) {
    return (
      <div className="min-h-screen grid place-items-center text-mute">
        {error ? <div className="text-red-600">{error}</div> : 'טוען…'}
      </div>
    );
  }

  const hasData = boot.months.length > 0;

  return (
    <div className="min-h-screen pb-16">
      <TopBar
        months={boot.months}
        month={month}
        onMonth={setMonth}
        view={view}
        onView={setView}
        onUpload={() => setUploadOpen(true)}
        hasData={hasData}
      />

      <main className="mx-auto max-w-6xl px-4 mt-6">
        {!hasData && <EmptyState onUpload={() => setUploadOpen(true)} />}
        {hasData && view === 'month' && data && (
          <Dashboard
            data={data}
            categories={categories}
            loading={loading}
            onChanged={refreshMonth}
          />
        )}
        {hasData && view === 'trends' && (
          <TrendsView categories={categories} currentMonth={month} onPickMonth={(m) => { setMonth(m); setView('month'); }} />
        )}
        {error && hasData && <div className="mt-4 text-sm text-red-600">{error}</div>}
      </main>

      {uploadOpen && (
        <UploadModal
          onClose={() => setUploadOpen(false)}
          onImported={onImported}
        />
      )}
    </div>
  );
}
