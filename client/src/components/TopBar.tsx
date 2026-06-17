import type { MonthSummary } from '../types';
import { hebMonth } from '../format';

interface Props {
  months: MonthSummary[];
  month: string | null;
  onMonth: (m: string) => void;
  view: 'month' | 'trends';
  onView: (v: 'month' | 'trends') => void;
  onUpload: () => void;
  hasData: boolean;
}

export default function TopBar({ months, month, onMonth, view, onView, onUpload, hasData }: Props) {
  const idx = month ? months.findIndex((m) => m.month === month) : -1;
  const prev = idx > 0 ? months[idx - 1].month : null;
  const next = idx >= 0 && idx < months.length - 1 ? months[idx + 1].month : null;

  return (
    <header className="sticky top-0 z-30 bg-page/80 backdrop-blur border-b border-line">
      <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-2xl">💸</span>
          <div className="leading-tight">
            <div className="font-extrabold text-lg tracking-tight">MoneyWise</div>
            <div className="text-[11px] text-mute -mt-0.5">לאן הלך הכסף החודש</div>
          </div>
        </div>

        {hasData && view === 'month' && month && (
          <div className="flex items-center gap-1">
            <button
              className="btn-ghost !px-2.5 disabled:opacity-30"
              disabled={!prev}
              onClick={() => prev && onMonth(prev)}
              title="חודש קודם"
            >
              <Chevron dir="right" />
            </button>
            <select
              dir="rtl"
              className="input !w-auto text-base font-bold text-center cursor-pointer min-w-[150px]"
              value={month}
              onChange={(e) => onMonth(e.target.value)}
            >
              {[...months].reverse().map((m) => (
                <option key={m.month} value={m.month}>{hebMonth(m.month)}</option>
              ))}
            </select>
            <button
              className="btn-ghost !px-2.5 disabled:opacity-30"
              disabled={!next}
              onClick={() => next && onMonth(next)}
              title="חודש הבא"
            >
              <Chevron dir="left" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {hasData && (
            <div className="flex rounded-xl border border-line bg-white p-0.5">
              <Tab active={view === 'month'} onClick={() => onView('month')}>חודש</Tab>
              <Tab active={view === 'trends'} onClick={() => onView('trends')}>מגמות</Tab>
            </div>
          )}
          <button className="btn-primary" onClick={onUpload}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            העלאת דוחות
          </button>
        </div>
      </div>
    </header>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 rounded-[10px] text-sm font-medium transition-colors ${active ? 'bg-brand text-white' : 'text-mute hover:text-ink'}`}
    >
      {children}
    </button>
  );
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: dir === 'left' ? 'rotate(180deg)' : undefined }}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}
