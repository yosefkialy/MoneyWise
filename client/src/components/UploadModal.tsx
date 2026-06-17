import { useCallback, useRef, useState } from 'react';
import { api } from '../api';
import type { ImportResult } from '../types';
import { hebMonth, moneyShort } from '../format';

interface Props {
  onClose: () => void;
  onImported: (latestMonth: string | null) => Promise<void>;
}

export default function UploadModal({ onClose, onImported }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((list: FileList | File[]) => {
    const ok = [...list].filter((f) => /\.(csv|xlsx)$/i.test(f.name));
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name + f.size));
      return [...prev, ...ok.filter((f) => !names.has(f.name + f.size))];
    });
    setResults(null);
  }, []);

  const doImport = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.import(files);
      setResults(res.results);
      setFiles([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    const months = (results ?? []).filter((r) => r.month).map((r) => r.month!) as string[];
    const latest = months.length ? months.sort()[months.length - 1] : null;
    await onImported(latest);
    onClose();
  };

  const okCount = results?.filter((r) => r.status !== 'error').length ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-pop w-full max-w-xl p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-xl">העלאת דוחות אשראי</h3>
        <p className="text-sm text-mute mt-1">
          קבצי CSV או Excel מאתרי חברות האשראי (כאל וישראכרט). אפשר להעלות כמה קבצים יחד — מכל החודשים ומכל הכרטיסים.
        </p>

        {!results && (
          <>
            <div
              className={`mt-4 rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${drag ? 'border-brand bg-brand-soft' : 'border-line hover:border-brand/50'}`}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
            >
              <div className="text-4xl">📂</div>
              <div className="font-medium mt-2">גוררים לכאן קבצים או לוחצים לבחירה</div>
              <div className="text-xs text-mute mt-1">.csv / .xlsx — עד 40 קבצים בבת אחת</div>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".csv,.xlsx"
                className="hidden"
                onChange={(e) => e.target.files && addFiles(e.target.files)}
              />
            </div>

            {files.length > 0 && (
              <div className="mt-3 max-h-44 overflow-y-auto divide-y divide-line/60 border border-line rounded-xl">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                    <span className="text-mute">📄</span>
                    <span className="flex-1 truncate">{f.name}</span>
                    <button className="text-mute hover:text-red-600 px-1" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
              </div>
            )}

            {error && <div className="mt-3 text-sm text-red-600">{error}</div>}

            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={onClose}>סגירה</button>
              <button className="btn-primary min-w-32 justify-center" disabled={!files.length || busy} onClick={doImport}>
                {busy ? 'מייבא…' : `ייבוא ${files.length || ''} קבצים`}
              </button>
            </div>
          </>
        )}

        {results && (
          <>
            <div className="mt-4 max-h-72 overflow-y-auto space-y-1.5">
              {results.map((r, i) => (
                <div
                  key={i}
                  className={`rounded-xl border px-3 py-2 text-sm ${r.status === 'error' ? 'border-red-200 bg-red-50/60' : 'border-emerald-200 bg-emerald-50/40'}`}
                >
                  <div className="flex items-center gap-2">
                    <span>{r.status === 'error' ? '⚠️' : r.status === 'updated' ? '🔄' : '✅'}</span>
                    <span className="flex-1 truncate font-medium">{r.file}</span>
                    {r.month && <span className="text-xs text-mute">{hebMonth(r.month)}</span>}
                  </div>
                  {r.status === 'error' ? (
                    <div className="text-xs text-red-700 mt-0.5 pr-6">{r.error}</div>
                  ) : (
                    <div className="text-xs text-mute mt-0.5 pr-6">
                      {r.card} · {r.count} חיובים · <b className="num">{moneyShort(r.total ?? 0)}</b>
                      {r.status === 'updated' && ' · דוח קיים עודכן'}
                      {r.editsKept ? ` · נשמרו ${r.editsKept} עריכות שלך` : ''}
                      {r.warnings?.length ? <div className="text-amber-700 mt-0.5">⚠ {r.warnings.join('; ')}</div> : null}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setResults(null)}>העלאת קבצים נוספים</button>
              <button className="btn-primary" onClick={finish}>
                {okCount ? 'מעבר לנתונים' : 'סגירה'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
