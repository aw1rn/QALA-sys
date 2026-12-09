import { ArrowDownWideNarrow, MapPin, Play, Search, Star, ThumbsUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api, fmtDate } from './api';
import type { CitizenRequest, RequestsSummary } from './api';
import { APPEAL_T, KIND_LABELS } from './appealsI18n';
import { useSys } from './context';
import { REQUEST_CATEGORY_LABELS, STATUS_LABELS } from './i18n';
import { AppealDetail, DeadlineBadge } from './RequestsView';
import { Badge, btnGhost, card, inputCls, statusTone, useToast } from './ui';

/* Орындаушының жұмыс орны: барлық тұрғындардың өтініштер кезегі */
type QueueTab = 'review' | 'in_progress' | 'overdue' | 'closed' | 'all';

export function ExecutorView() {
  const { lang, districtName } = useSys();
  const a = APPEAL_T[lang];
  const toast = useToast();
  const [tab, setTab] = useState<QueueTab>('review');
  const [items, setItems] = useState<CitizenRequest[]>([]);
  const [summary, setSummary] = useState<RequestsSummary | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'deadline' | 'new'>('deadline');
  const [category, setCategory] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ all: '1' });
    if (tab !== 'all' && tab !== 'closed') p.set('status', tab);
    if (q.trim()) p.set('q', q.trim());
    if (category) p.set('category', category);
    if (mineOnly) p.set('assigned', 'me');
    api<{ requests: CitizenRequest[]; summary: RequestsSummary }>(`/api/sys/requests?${p}`)
      .then((r) => {
        setItems(tab === 'closed' ? r.requests.filter((x) => x.status === 'resolved' || x.status === 'rejected') : r.requests);
        setSummary(r.summary);
      })
      .catch((e: ApiError) => toast('error', e.message));
  }, [tab, q, category, mineOnly, toast]);
  useEffect(() => {
    const h = window.setTimeout(load, q ? 250 : 0);
    return () => window.clearTimeout(h);
  }, [load, q]);

  const sorted = useMemo(() => {
    const xs = [...items];
    if (sort === 'deadline') xs.sort((x, y) => (x.deadline || '').localeCompare(y.deadline || ''));
    else xs.sort((x, y) => y.created_at.localeCompare(x.created_at));
    return xs;
  }, [items, sort]);

  const rated = items.filter((x) => x.rating);
  const avg = rated.length ? rated.reduce((s, x) => s + (x.rating || 0), 0) / rated.length : null;

  const take = async (r: CitizenRequest) => {
    try {
      await api(`/api/sys/requests/${r.id}`, { method: 'PUT', body: { status: 'in_progress', adminComment: '' } });
      toast('success', `${r.reg_no}: ${a.takenToWork}`);
      load();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };

  const tabs: Array<{ id: QueueTab; label: string; count?: number; tone: string }> = [
    { id: 'review', label: a.queueNew, count: summary?.review, tone: 'text-amber-600 dark:text-amber-400' },
    { id: 'in_progress', label: a.queueWork, count: summary?.in_progress, tone: 'text-sky-600 dark:text-sky-400' },
    { id: 'overdue', label: a.overdue, count: summary?.overdue, tone: 'text-rose-600 dark:text-rose-400' },
    { id: 'closed', label: a.queueDone, count: summary ? summary.resolved + summary.rejected : undefined, tone: 'text-emerald-600 dark:text-emerald-400' },
    { id: 'all', label: a.all, count: summary?.total, tone: 'text-slate-900 dark:text-slate-100' },
  ];

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-1`}>
        <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">{a.queue}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{a.queueHint}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`rounded-2xl p-3 text-left transition ${tab === x.id ? 'bg-white ring-2 ring-sky-400 dark:bg-white/15' : 'bg-white/60 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10'}`}
          >
            <p className={`font-display text-2xl font-extrabold tabular-nums ${x.tone}`}>{x.count ?? '…'}</p>
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{x.label}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative block flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={a.search} className={`${inputCls} pl-9`} />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} sm:!w-auto`} aria-label={a.allCategories}>
          <option value="">{a.allCategories}</option>
          {Object.keys(REQUEST_CATEGORY_LABELS).map((c) => (
            <option key={c} value={c}>{REQUEST_CATEGORY_LABELS[c][lang]}</option>
          ))}
        </select>
        <button type="button" className={btnGhost} onClick={() => setSort((s) => (s === 'deadline' ? 'new' : 'deadline'))}>
          <ArrowDownWideNarrow className="h-4 w-4" /> {sort === 'deadline' ? a.sortDeadline : a.sortNew}
        </button>
        <button
          type="button"
          aria-pressed={mineOnly}
          className={`${btnGhost} ${mineOnly ? '!bg-sky-500/15 !text-sky-700 dark:!text-sky-300' : ''}`}
          onClick={() => setMineOnly((v) => !v)}
        >
          {a.mineAssigned}
        </button>
      </div>

      {tab === 'closed' && avg !== null && (
        <p className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {a.avgRating}: <b className="tabular-nums">{avg.toFixed(1)}</b> ({rated.length})
        </p>
      )}

      <ul className="space-y-2">
        {sorted.map((r) => (
          <li key={r.id} className={`${card} !p-4 flex flex-col gap-2 sm:flex-row sm:items-center`}>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button type="button" onClick={() => setOpenId(r.id)} className="font-mono text-sm font-bold text-sky-700 hover:underline dark:text-sky-400">
                  {r.reg_no}
                </button>
                <Badge tone={statusTone(r.status)}>{STATUS_LABELS[r.status]?.[lang]}</Badge>
                <Badge>{KIND_LABELS[r.kind]?.[lang].title}</Badge>
                <Badge>{REQUEST_CATEGORY_LABELS[r.category]?.[lang]}</Badge>
                {r.assigned_name && <Badge tone="sky">{a.assignedTo}: {r.assigned_name}</Badge>}
                <DeadlineBadge r={r} />
                {r.votes > 0 && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <ThumbsUp className="h-3 w-3" /> {r.votes}
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-sm text-slate-900 dark:text-slate-100" translate="no">{r.description}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {districtName(r.district)} · <span translate="no">{r.address}</span></span>
                <span>· <span translate="no">{r.author}</span></span>
                <span>· {fmtDate(r.created_at, lang)}</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {r.status === 'review' && (
                <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => take(r)}>
                  <Play className="h-3.5 w-3.5" /> {a.quickTake}
                </button>
              )}
              <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => setOpenId(r.id)}>
                {a.open}
              </button>
            </div>
          </li>
        ))}
        {!sorted.length && <li className={`${card} text-center text-sm text-slate-500`}>—</li>}
      </ul>

      {openId !== null && <AppealDetail id={openId} adminActions onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
