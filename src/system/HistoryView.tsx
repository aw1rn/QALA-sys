import { Bot, ClipboardList, FileDown, KeyRound, Scale, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, fmtDate } from './api';
import type { HistoryItem } from './api';
import { useSys } from './context';
import { btnDanger, card, inputCls, useToast } from './ui';

const ICONS: Record<string, typeof Search> = { search: Search, compare: Scale, ai: Bot, export: FileDown, request: ClipboardList, auth: KeyRound };

export function HistoryView() {
  const { t, lang } = useSys();
  const toast = useToast();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const kinds: Array<[string, string]> = [
    ['', t.allKinds],
    ['search', t.kindSearch],
    ['compare', t.kindCompare],
    ['ai', t.kindAi],
    ['export', t.kindExport],
    ['request', t.kindRequest],
    ['auth', t.kindAuth],
  ];

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (kind) p.set('kind', kind);
    if (q.trim()) p.set('q', q.trim());
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    api<{ history: HistoryItem[] }>(`/api/sys/history?${p}`)
      .then((r) => setItems(r.history))
      .catch((e: ApiError) => toast('error', e.message));
  }, [kind, q, from, to, toast]);

  useEffect(() => {
    const h = window.setTimeout(load, 250);
    return () => window.clearTimeout(h);
  }, [load]);

  const clear = async () => {
    if (!window.confirm(t.confirmDelete)) return;
    await api('/api/sys/history', { method: 'DELETE' }).catch(() => undefined);
    toast('success', t.deleted);
    load();
  };

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-1.5">
          {kinds.map(([k, l]) => (
            <button key={k || 'all'} type="button" onClick={() => setKind(k)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${kind === k ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className={inputCls} />
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {t.from}
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} !py-2`} />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {t.to}
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} !py-2`} />
          </label>
          <button type="button" className={btnDanger} onClick={clear}>
            <Trash2 className="h-4 w-4" /> {t.clearHistory}
          </button>
        </div>
      </div>

      <div className={card}>
        {items.length === 0 ? (
          <p className="text-center text-sm text-slate-500">{t.noHistory}</p>
        ) : (
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
            {items.map((h) => {
              const Icon = ICONS[h.kind] || Search;
              let details = '';
              try {
                const d = JSON.parse(h.details) as Record<string, unknown>;
                details = Object.entries(d)
                  .filter(([, v]) => v !== '' && v !== null && v !== undefined)
                  .slice(0, 4)
                  .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : v}`)
                  .join(' · ');
              } catch {
                // ignore
              }
              return (
                <li key={h.id} className="flex items-start gap-3 py-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{h.title}</p>
                    {details && <p className="truncate text-xs text-slate-500">{details}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">{fmtDate(h.created_at, lang)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
