import { CheckCircle2, Clock3, Eye, EyeOff, FileText, Map as MapIcon, MapPin, Pencil, Plus, Search, Sparkles, Star, ThumbsUp, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, api, fmtDate } from './api';
import type { AppealPoint, CitizenRequest, RequestEvent, RequestsSummary } from './api';
import { AGENCY_LABELS, APPEAL_T, KIND_LABELS, STATUS_COLORS, trEvent } from './appealsI18n';
import { useSys } from './context';
import { REQUEST_CATEGORY_LABELS, STATUS_LABELS } from './i18n';
import { SysMap } from './SysMap';
import type { MapPoint } from './SysMap';
import { Badge, Field, Modal, btnDanger, btnGhost, btnPrimary, card, inputCls, statusTone, useToast } from './ui';

/*
 * «Qala Жүйе» өтініштері — eOtinish үлгісі:
 * тіркеу нөмірі, өтініш түрі, жауапты мекеме, 15 күндік мерзім,
 * қарау барысы (тарих), мекеменің жауабы, бағалау және қала картасы.
 */

const CATS = Object.keys(REQUEST_CATEGORY_LABELS);
const KINDS = Object.keys(KIND_LABELS);
const STATUSES = ['review', 'in_progress', 'resolved', 'rejected'];

type FormState = {
  id?: number;
  kind: string;
  category: string;
  district: string;
  address: string;
  description: string;
  lat: number;
  lng: number;
  isPublic: boolean;
};

const daysUntil = (s: string | null) => {
  if (!s) return null;
  const d = new Date(`${s.replace(' ', 'T')}Z`).getTime();
  return Math.ceil((d - Date.now()) / 86_400_000);
};

/* ---------------- Мерзім белгісі ---------------- */
export function DeadlineBadge({ r }: { r: Pick<CitizenRequest, 'status' | 'deadline' | 'overdue'> }) {
  const { lang } = useSys();
  const a = APPEAL_T[lang];
  if (r.status === 'resolved' || r.status === 'rejected') return null;
  if (r.overdue) return <Badge tone="rose">{a.overdue}</Badge>;
  const n = daysUntil(r.deadline);
  if (n === null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
      <Clock3 className="h-3 w-3" /> {a.daysLeft(n)}
    </span>
  );
}

/* ---------------- Жалпы бөлім: менің өтініштерім + карта ---------------- */
export function RequestsView({ initialView = 'list' }: { initialView?: 'list' | 'map' }) {
  const { lang, focusAppealId } = useSys();
  const a = APPEAL_T[lang];
  const [view, setView] = useState<'list' | 'map'>(initialView);
  const [formOpen, setFormOpen] = useState<FormState | null>(null);
  const [created, setCreated] = useState<CitizenRequest | null>(null);
  const [detailId, setDetailId] = useState<number | null>(focusAppealId);
  const [mapFocus, setMapFocus] = useState<{ id: number; lat: number; lng: number } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const { user } = useSys();

  useEffect(() => setView(initialView), [initialView]);

  const newAppeal = () =>
    setFormOpen({ kind: 'complaint', category: '', district: user.district, address: '', description: '', lat: 0, lng: 0, isPublic: true });

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold ${view === v ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}
            >
              {v === 'list' ? <FileText className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}
              {v === 'list' ? a.myAppeals : a.appealsMap}
            </button>
          ))}
        </div>
        <button type="button" className={btnPrimary} onClick={newAppeal}>
          <Plus className="h-4 w-4" /> {a.submitAppeal}
        </button>
      </div>

      {view === 'list' ? (
        <MyAppeals key={reloadKey} onOpen={setDetailId} onEdit={(f) => setFormOpen(f)} />
      ) : (
        <AppealsMap key={reloadKey} focus={mapFocus} onOpen={setDetailId} />
      )}

      {formOpen && (
        <AppealForm
          initial={formOpen}
          onClose={() => setFormOpen(null)}
          onSaved={(r, isNew) => {
            setFormOpen(null);
            setReloadKey((k) => k + 1);
            if (isNew) setCreated(r);
          }}
        />
      )}

      {created && (
        <Modal title={a.successTitle} onClose={() => setCreated(null)}>
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{a.regNo}</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">{created.reg_no}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-left text-sm">
              <div className="rounded-2xl bg-slate-500/5 p-3">
                <p className="text-[11px] text-slate-500">{a.recipient}</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{AGENCY_LABELS[created.category]?.[lang] || created.recipient}</p>
              </div>
              <div className="rounded-2xl bg-slate-500/5 p-3">
                <p className="text-[11px] text-slate-500">{a.deadline}</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{created.deadline ? fmtDate(created.deadline, lang, false) : '—'}</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{a.successText}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                className={btnPrimary}
                onClick={() => {
                  if (created.lat && created.lng) setMapFocus({ id: created.id, lat: created.lat, lng: created.lng });
                  setView('map');
                  setCreated(null);
                }}
              >
                <MapIcon className="h-4 w-4" /> {a.showOnMap}
              </button>
              <button type="button" className={btnGhost} onClick={() => setCreated(null)}>
                {a.close}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {detailId !== null && (
        <AppealDetail
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={() => setReloadKey((k) => k + 1)}
          onEdit={(f) => {
            setDetailId(null);
            setFormOpen(f);
          }}
          onShowOnMap={(p) => {
            setDetailId(null);
            setMapFocus(p);
            setView('map');
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Менің өтініштерім ---------------- */
function MyAppeals({ onOpen, onEdit }: { onOpen: (id: number) => void; onEdit: (f: FormState) => void }) {
  const { t, lang, districtName } = useSys();
  const a = APPEAL_T[lang];
  const toast = useToast();
  const [items, setItems] = useState<CitizenRequest[]>([]);
  const [summary, setSummary] = useState<RequestsSummary | null>(null);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filter) params.set('status', filter);
    if (q.trim()) params.set('q', q.trim());
    setLoading(true);
    api<{ requests: CitizenRequest[]; summary: RequestsSummary }>(`/api/sys/requests?${params}`)
      .then((r) => {
        setItems(r.requests);
        setSummary(r.summary);
      })
      .catch((e: ApiError) => toast('error', e.message))
      .finally(() => setLoading(false));
  }, [filter, q, toast]);
  useEffect(() => {
    const h = window.setTimeout(load, q ? 250 : 0);
    return () => window.clearTimeout(h);
  }, [load, q]);

  const tiles: Array<{ key: string; label: string; value: number; tone: string }> = summary
    ? [
        { key: '', label: a.total, value: summary.total, tone: 'text-slate-900 dark:text-slate-100' },
        { key: 'review', label: STATUS_LABELS.review[lang], value: summary.review, tone: 'text-amber-600 dark:text-amber-400' },
        { key: 'in_progress', label: STATUS_LABELS.in_progress[lang], value: summary.in_progress, tone: 'text-sky-600 dark:text-sky-400' },
        { key: 'resolved', label: STATUS_LABELS.resolved[lang], value: summary.resolved, tone: 'text-emerald-600 dark:text-emerald-400' },
        { key: 'rejected', label: STATUS_LABELS.rejected[lang], value: summary.rejected, tone: 'text-rose-600 dark:text-rose-400' },
        { key: 'overdue', label: a.overdue, value: summary.overdue, tone: 'text-rose-700 dark:text-rose-300' },
      ]
    : [];

  const withdraw = async (r: CitizenRequest) => {
    if (!window.confirm(`${a.withdrawConfirm}\n${r.reg_no}`)) return;
    try {
      await api(`/api/sys/requests/${r.id}`, { method: 'DELETE' });
      toast('success', t.deleted);
      load();
    } catch (err) {
      toast('error', (err as ApiError).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((x) => (
          <button
            key={x.key || 'all'}
            type="button"
            onClick={() => setFilter(x.key)}
            aria-pressed={filter === x.key}
            className={`rounded-2xl p-3 text-left transition ${filter === x.key ? 'bg-white ring-2 ring-sky-400 dark:bg-white/15' : 'bg-white/60 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10'}`}
          >
            <p className={`font-display text-2xl font-extrabold tabular-nums ${x.tone}`}>{x.value}</p>
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{x.label}</p>
          </button>
        ))}
      </div>

      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={a.search} className={`${inputCls} pl-9`} />
      </label>

      {!loading && items.length === 0 ? (
        <div className={`${card} text-center text-sm text-slate-500`}>{t.noRequests}</div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {items.map((r) => (
            <li key={r.id} className={`${card} flex flex-col gap-2`}>
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => onOpen(r.id)} className="font-mono text-sm font-bold text-sky-700 hover:underline dark:text-sky-400">
                  {r.reg_no}
                </button>
                <span className="text-[11px] text-slate-400">{fmtDate(r.created_at, lang)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={statusTone(r.status)}>{STATUS_LABELS[r.status]?.[lang] || r.status}</Badge>
                <Badge>{KIND_LABELS[r.kind]?.[lang].title || r.kind}</Badge>
                <Badge>{REQUEST_CATEGORY_LABELS[r.category]?.[lang] || r.category}</Badge>
                <DeadlineBadge r={r} />
              </div>
              <p className="line-clamp-3 text-sm text-slate-900 dark:text-slate-100" translate="no">{r.description}</p>
              <p className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                <MapPin className="h-3 w-3 shrink-0" /> {districtName(r.district)} · <span translate="no">{r.address}</span>
              </p>
              {r.admin_comment && (r.status === 'resolved' || r.status === 'rejected') && (
                <p className="line-clamp-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                  <b>{a.answer}:</b> {trEvent(r.admin_comment, lang)}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => onOpen(r.id)}>
                  <Eye className="h-3.5 w-3.5" /> {a.details}
                </button>
                {r.status === 'review' && (
                  <>
                    <button
                      type="button"
                      className={`${btnGhost} !py-1.5 text-xs`}
                      onClick={() => onEdit({ id: r.id, kind: r.kind, category: r.category, district: r.district, address: r.address, description: r.description, lat: r.lat || 0, lng: r.lng || 0, isPublic: r.is_public })}
                    >
                      <Pencil className="h-3.5 w-3.5" /> {t.edit}
                    </button>
                    <button type="button" className={`${btnDanger} !py-1.5 text-xs`} onClick={() => withdraw(r)}>
                      <Undo2 className="h-3.5 w-3.5" /> {a.withdraw}
                    </button>
                  </>
                )}
                {r.votes > 0 && (
                  <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500">
                    <ThumbsUp className="h-3.5 w-3.5" /> {r.votes}
                  </span>
                )}
                {r.rating ? (
                  <span className="ml-auto inline-flex items-center gap-0.5 text-xs text-amber-500" aria-label={`${a.rated}: ${r.rating}`}>
                    {Array.from({ length: r.rating }, (_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Өтініштер картасы ---------------- */
function AppealsMap({ focus, onOpen }: { focus: { id: number; lat: number; lng: number } | null; onOpen: (id: number) => void }) {
  const { lang } = useSys();
  const a = APPEAL_T[lang];
  const toast = useToast();
  const [points, setPoints] = useState<AppealPoint[]>([]);
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [days, setDays] = useState(90);

  useEffect(() => {
    const p = new URLSearchParams({ days: String(days) });
    if (status) p.set('status', status);
    if (category) p.set('category', category);
    api<{ points: AppealPoint[] }>(`/api/sys/requests/map?${p}`)
      .then((r) => setPoints(r.points))
      .catch((e: ApiError) => toast('error', e.message));
  }, [status, category, days, toast]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of points) c[p.status] = (c[p.status] || 0) + 1;
    return c;
  }, [points]);

  const mapPoints: MapPoint[] = useMemo(
    () =>
      // Менің өтініштерім мен жаңа өтініш үстінде тұруы үшін соңына қоямыз
      [...points]
        .sort((x, y) => Number(x.mine) - Number(y.mine) || Number(x.id === focus?.id) - Number(y.id === focus?.id))
        .map((p) => ({
          id: p.id,
          lat: p.lat,
          lng: p.lng,
          color: STATUS_COLORS[p.status] || '#64748b',
          radius: p.id === focus?.id ? 12 : p.mine ? 9 : 7,
          stroke: p.id === focus?.id ? '#f97316' : p.mine ? '#0f172a' : undefined,
          title: `${p.reg_no} · ${REQUEST_CATEGORY_LABELS[p.category]?.[lang] || p.category} · ${STATUS_LABELS[p.status]?.[lang] || p.status}${p.overdue ? ` · ${a.overdue}` : ''}\n${p.address}`,
        })),
    [points, focus, lang, a.overdue]
  );

  const recent = points.slice(0, 8);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_340px]">
      <div className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} !w-auto`} aria-label={a.allStatuses}>
            <option value="">{a.allStatuses}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s][lang]}</option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} !w-auto`} aria-label={a.allCategories}>
            <option value="">{a.allCategories}</option>
            {CATS.map((c) => (
              <option key={c} value={c}>{REQUEST_CATEGORY_LABELS[c][lang]}</option>
            ))}
          </select>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inputCls} !w-auto`} aria-label={a.period}>
            {[30, 90, 180].map((d) => (
              <option key={d} value={d}>{a.days(d)}</option>
            ))}
            <option value={365}>{a.year}</option>
          </select>
          <span className="ml-auto self-center text-xs font-semibold text-slate-500">{a.appealsOnMapCount(points.length)}</span>
        </div>
        <SysMap points={mapPoints} height={520} focus={focus} onSelect={(id) => onOpen(Number(id))} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-semibold">{a.legend}:</span>
          {STATUSES.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-white shadow" style={{ background: STATUS_COLORS[s] }} />
              {STATUS_LABELS[s][lang]} <span className="tabular-nums text-slate-400">({counts[s] || 0})</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-full border-[3px] border-slate-900 bg-slate-300 dark:border-white" /> {a.mine}
          </span>
        </div>
      </div>

      <div className={`${card} space-y-2`}>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{lang === 'kk' ? 'Соңғы өтініштер' : 'Последние обращения'}</h3>
        <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
          {recent.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOpen(p.id)} className="w-full py-2.5 text-left hover:opacity-80">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLORS[p.status] }} />
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{p.reg_no}</span>
                  {p.mine && <Badge tone="sky">{a.mine}</Badge>}
                  <span className="ml-auto text-slate-400">{fmtDate(p.created_at, lang, false)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-800 dark:text-slate-200" translate="no">{p.description}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500" translate="no">{p.address}</p>
              </button>
            </li>
          ))}
          {!recent.length && <li className="py-6 text-center text-xs text-slate-500">—</li>}
        </ul>
      </div>
    </div>
  );
}

/* ---------------- Өтініш беру / өзгерту ---------------- */
function AppealForm({ initial, onClose, onSaved }: { initial: FormState; onClose: () => void; onSaved: (r: CitizenRequest, isNew: boolean) => void }) {
  const { t, lang, districts } = useSys();
  const a = APPEAL_T[lang];
  const toast = useToast();
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [suggest, setSuggest] = useState<{ category: string; kind: string; confidence: number; reason: string; source: string } | null>(null);
  const [autoApplied, setAutoApplied] = useState(false);
  const [similar, setSimilar] = useState<Array<{ id: number; reg_no: string; category: string; description: string; distance_m: number; votes: number; mine: boolean }>>([]);
  const userPickedCategory = useRef(Boolean(initial.category));
  // База адресов Астаны: подсказки, «прыжок» точки к адресу и адрес по клику на карте
  const [addrHits, setAddrHits] = useState<Array<{ label: string; lat: number; lng: number; precision: string }>>([]);
  const [addrOpen, setAddrOpen] = useState(false);
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number } | null>(initial.lat ? { lat: initial.lat, lng: initial.lng } : null);
  const addressTyped = useRef(false);
  const addressAuto = useRef(false);

  const nearestDistrict = useCallback(
    (lat: number, lng: number) => districts.reduce((best, d) => ((d.lat - lat) ** 2 + (d.lng - lng) ** 2 < (best.lat - lat) ** 2 + (best.lng - lng) ** 2 ? d : best), districts[0])?.id,
    [districts]
  );

  const placePoint = useCallback(
    (lat: number, lng: number) => {
      setForm((f) => ({ ...f, lat, lng, district: nearestDistrict(lat, lng) || f.district }));
      setMapFocus({ lat, lng });
    },
    [nearestDistrict]
  );

  useEffect(() => {
    const q = form.address.trim();
    if (!addressTyped.current || q.length < 3) {
      setAddrHits([]);
      return;
    }
    const h = window.setTimeout(() => {
      api<{ results: typeof addrHits }>(`/api/geo/address?q=${encodeURIComponent(q)}`)
        .then((r) => {
          setAddrHits(r.results);
          const top = r.results[0];
          // точный дом или улица — точка сама переходит к адресу
          if (top && (top.precision === 'house' || top.precision === 'near_house' || top.precision === 'street' || top.precision === 'place')) placePoint(top.lat, top.lng);
        })
        .catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(h);
  }, [form.address, placePoint]);

  const chooseAddress = (hit: { label: string; lat: number; lng: number }) => {
    addressTyped.current = false;
    addressAuto.current = false;
    setForm((f) => ({ ...f, address: hit.label }));
    placePoint(hit.lat, hit.lng);
    setAddrOpen(false);
    setAddrHits([]);
  };

  // ИИ подсказывает категорию по тексту (Gemini или правила на сервере)
  useEffect(() => {
    const text = form.description.trim();
    if (text.length < 15) {
      setSuggest(null);
      return;
    }
    const h = window.setTimeout(() => {
      api<{ category: string; kind: string; confidence: number; reason: string; source: string }>('/api/sys/ai/classify', { method: 'POST', body: { text } })
        .then((r) => {
          setSuggest(r);
          if (!userPickedCategory.current && !form.id) {
            setForm((f) => ({ ...f, category: r.category, kind: r.kind }));
            setAutoApplied(true);
          }
        })
        .catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(h);
  }, [form.description, form.id]);

  // Похожие обращения рядом с выбранной точкой
  useEffect(() => {
    const text = form.description.trim();
    if (form.id || !form.lat || text.length < 10) {
      setSimilar([]);
      return;
    }
    const h = window.setTimeout(() => {
      api<{ items: typeof similar }>('/api/sys/requests/similar', { method: 'POST', body: { text, lat: form.lat, lng: form.lng, category: form.category } })
        .then((r) => setSimilar(r.items))
        .catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(h);
  }, [form.description, form.lat, form.lng, form.category, form.id]);

  const supportExisting = async (id: number, regNo: string) => {
    try {
      await api(`/api/sys/requests/${id}/vote`, { method: 'POST' });
      toast('success', `${a.similarSupported}: ${regNo}`);
      onClose();
    } catch (err) {
      toast('error', (err as ApiError).message);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.category) er.category = t.emptyField;
    if (!form.district) er.district = t.chooseDistrict;
    if (form.address.trim().length < 4) er.address = t.emptyField;
    if (form.description.trim().length < 10) er.description = lang === 'kk' ? 'Кемінде 10 таңба' : 'Минимум 10 символов';
    setErrors(er);
    if (Object.keys(er).length) return toast('warning', t.emptyField);
    setBusy(true);
    try {
      const { id, ...payload } = form;
      const r = await api<{ request: CitizenRequest }>(id ? `/api/sys/requests/${id}` : '/api/sys/requests', {
        method: id ? 'PUT' : 'POST',
        body: { ...payload, lat: form.lat || undefined, lng: form.lng || undefined },
      });
      toast('success', id ? t.saved : `${a.successTitle}: ${r.request.reg_no}`);
      onSaved(r.request, !id);
    } catch (err) {
      const ae = err as ApiError;
      if (ae.field) setErrors({ [ae.field]: ae.message });
      toast('error', ae.message);
    } finally {
      setBusy(false);
    }
  };

  const stepTitle = (n: number, text: string) => (
    <p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-sky-500/15 text-xs text-sky-700 dark:text-sky-300">{n}</span>
      {text}
    </p>
  );

  return (
    <Modal title={form.id ? t.edit : a.submitAppeal} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          {stepTitle(1, a.step1)}
          <Field label={a.kind} required group>
            <div className="grid grid-cols-2 gap-2">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={form.kind === k}
                  onClick={() => setForm({ ...form, kind: k })}
                  className={`rounded-2xl border p-2.5 text-left ${form.kind === k ? 'border-sky-400 bg-sky-500/10' : 'border-slate-200 bg-white/60 dark:border-white/10 dark:bg-white/5'}`}
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{KIND_LABELS[k][lang].title}</p>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">{KIND_LABELS[k][lang].hint}</p>
                </button>
              ))}
            </div>
          </Field>
          <Field label={a.category} error={errors.category} required group>
            <div className="flex flex-wrap gap-1.5">
              {CATS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={form.category === c}
                  onClick={() => {
                    userPickedCategory.current = true;
                    setAutoApplied(false);
                    setForm({ ...form, category: c });
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${form.category === c ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-slate-950' : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}
                >
                  {REQUEST_CATEGORY_LABELS[c][lang]}
                </button>
              ))}
            </div>
          </Field>
          {form.category && (
            <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
              <b>{a.recipient}:</b> {AGENCY_LABELS[form.category][lang]}
            </p>
          )}

          {stepTitle(2, a.step2)}
          <Field label={t.district} error={errors.district} required>
            <select value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className={inputCls}>
              <option value="">{t.chooseDistrict}</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>{lang === 'kk' ? d.kk : d.ru}</option>
              ))}
            </select>
          </Field>
          <Field label={t.address} error={errors.address} required>
            <div className="relative">
              <input
                value={form.address}
                autoComplete="off"
                onChange={(e) => {
                  addressTyped.current = true;
                  addressAuto.current = false;
                  setAddrOpen(true);
                  setForm({ ...form, address: e.target.value });
                }}
                onFocus={() => setAddrOpen(true)}
                onBlur={() => window.setTimeout(() => setAddrOpen(false), 150)}
                className={inputCls}
                placeholder={lang === 'kk' ? 'Тұран даңғылы, 24' : 'пр. Туран, 24'}
              />
              {addrOpen && addrHits.length > 0 && (
                <ul className="absolute left-0 right-0 top-full z-[1200] mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-slate-900" role="listbox">
                  {addrHits.map((h) => (
                    <li key={`${h.label}-${h.lat}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => chooseAddress(h)}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sky-50 dark:hover:bg-white/10"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                        <span className="min-w-0 flex-1 truncate text-slate-900 dark:text-slate-100" translate="no">{h.label}</span>
                        <span className="shrink-0 text-[10px] text-slate-400">{a.addrPrecision[h.precision] || ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Field>

          {stepTitle(3, a.step3)}
          <Field label={t.description} error={errors.description} hint={`${a.descHint} ${form.description.length}/2000`} required>
            <textarea rows={5} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </Field>
          {suggest && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-violet-500/10 px-3 py-2 text-xs text-violet-950 dark:text-violet-100">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <b>{a.aiSuggest}{suggest.source === 'rules' ? ` (${a.aiRules})` : ' · Gemini'}:</b>
              <span>{REQUEST_CATEGORY_LABELS[suggest.category]?.[lang]} · {KIND_LABELS[suggest.kind]?.[lang].title}</span>
              {suggest.reason && <span className="opacity-75">— {suggest.reason}</span>}
              {form.category === suggest.category && form.kind === suggest.kind ? (
                autoApplied && <span className="w-full opacity-75">{a.aiApplied}</span>
              ) : (
                <button
                  type="button"
                  className="ml-auto rounded-lg bg-violet-600 px-2.5 py-1 font-bold text-white"
                  onClick={() => {
                    userPickedCategory.current = true;
                    setForm((f) => ({ ...f, category: suggest.category, kind: suggest.kind }));
                  }}
                >
                  {a.aiApply}
                </button>
              )}
            </div>
          )}
          {similar.length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-300/60 bg-amber-500/10 p-3">
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">{a.similarTitle}</p>
              <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">{a.similarHint}</p>
              {similar.map((s) => (
                <div key={s.id} className="flex items-start gap-2 rounded-lg bg-white/70 p-2 text-xs dark:bg-white/5">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      {s.reg_no} · {a.meters(s.distance_m)} · <ThumbsUp className="inline h-3 w-3" /> {s.votes}
                    </p>
                    <p className="line-clamp-2 text-slate-700 dark:text-slate-300" translate="no">{s.description}</p>
                  </div>
                  {s.mine ? (
                    <span className="shrink-0 text-[11px] text-slate-500">{a.similarMine}</span>
                  ) : (
                    <button type="button" className="shrink-0 rounded-lg bg-amber-500 px-2.5 py-1 font-bold text-slate-950" onClick={() => supportExisting(s.id, s.reg_no)}>
                      {a.similarSupport}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} className="mt-0.5 h-4 w-4 accent-sky-600" />
            <span>
              {a.isPublic}
              {!form.isPublic && <span className="block text-xs text-slate-500">{a.publicNo}</span>}
            </span>
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{form.id ? t.save : a.submitAppeal}</button>
            <button type="button" className={btnGhost} onClick={onClose}>{t.cancel}</button>
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {a.mapHint} {form.lat ? <span className="text-emerald-600">· {t.pointPicked} ({form.lat.toFixed(4)}, {form.lng.toFixed(4)})</span> : null}
          </p>
          <SysMap
            points={[]}
            height={460}
            focus={mapFocus}
            picked={form.lat ? { lat: form.lat, lng: form.lng } : null}
            onPick={(lat, lng) => {
              // нүктеге ең жақын аудан + мекенжай базасынан ең жақын мекенжай
              setForm((f) => ({ ...f, lat, lng, district: nearestDistrict(lat, lng) || f.district }));
              api<{ result: { label: string } | null }>(`/api/geo/address/reverse?lat=${lat}&lng=${lng}`)
                .then((r) => {
                  if (!r.result) return;
                  setForm((f) => (!f.address.trim() || addressAuto.current ? { ...f, address: r.result!.label } : f));
                  addressAuto.current = true;
                  addressTyped.current = false;
                })
                .catch(() => undefined);
            }}
          />
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Өтініш картасы (толық ақпарат) ---------------- */
export function AppealDetail({
  id,
  onClose,
  onChanged,
  onEdit,
  onShowOnMap,
  adminActions,
}: {
  id: number;
  onClose: () => void;
  onChanged?: () => void;
  onEdit?: (f: FormState) => void;
  onShowOnMap?: (p: { id: number; lat: number; lng: number }) => void;
  adminActions?: boolean;
}) {
  const { t, lang, districtName, user } = useSys();
  const a = APPEAL_T[lang];
  const toast = useToast();
  const [data, setData] = useState<{ request: CitizenRequest; events: RequestEvent[]; mine: boolean } | null>(null);
  const [stars, setStars] = useState(0);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [executors, setExecutors] = useState<Array<{ id: number; full_name: string; role: string }>>([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!adminActions || user.role !== 'admin') return;
    api<{ users: Array<{ id: number; full_name: string; role: string }> }>('/api/sys/users')
      .then((d) => setExecutors(d.users.filter((u) => u.role === 'executor' || u.role === 'admin')))
      .catch(() => {});
  }, [adminActions, user.role]);

  const load = useCallback(() => {
    api<{ request: CitizenRequest; events: RequestEvent[]; mine: boolean }>(`/api/sys/requests/${id}`)
      .then((d) => {
        setData(d);
        setStars(d.request.rating || 0);
        setAnswer(d.request.admin_comment || '');
      })
      .catch((e: ApiError) => {
        toast('error', e.message);
        closeRef.current();
      });
  }, [id, toast]);
  useEffect(load, [load]);

  if (!data) return null;
  const r = data.request;
  const closed = r.status === 'resolved' || r.status === 'rejected';
  const isAdmin = user.role === 'admin';
  const isStaff = isAdmin || user.role === 'executor';

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast('success', ok);
      load();
      onChanged?.();
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const actorLabel = (e: RequestEvent) => {
    const base = e.actor === 'executor' ? a.executor : e.actor === 'author' ? a.author : a.system;
    return e.actor_name && e.actor === 'executor' ? `${base}: ${e.actor_name}` : base;
  };

  const info: Array<[string, string]> = [
    [a.kind, KIND_LABELS[r.kind]?.[lang].title || r.kind],
    [a.category, REQUEST_CATEGORY_LABELS[r.category]?.[lang] || r.category],
    [a.recipient, AGENCY_LABELS[r.category]?.[lang] || r.recipient],
    [t.district, districtName(r.district)],
    [a.submitted, fmtDate(r.created_at, lang)],
    [a.deadline, r.deadline ? fmtDate(r.deadline, lang, false) : '—'],
  ];
  if (r.answered_at) info.push([a.answeredAt, fmtDate(r.answered_at, lang)]);
  if (r.author) info.push([a.author, r.author]);

  return (
    <Modal title={r.reg_no} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={statusTone(r.status)}>{STATUS_LABELS[r.status]?.[lang] || r.status}</Badge>
            <DeadlineBadge r={r} />
            {!r.is_public && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <EyeOff className="h-3 w-3" /> {a.publicNo}
              </span>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            {info.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                <dd className="text-slate-900 dark:text-slate-100">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="space-y-1">
            <p className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
              <MapPin className="h-3 w-3" /> <span translate="no">{r.address}</span>
            </p>
            <p className="whitespace-pre-wrap rounded-2xl bg-slate-500/5 p-3 text-sm text-slate-900 dark:text-slate-100" translate="no">{r.description}</p>
          </div>

          <div className={`rounded-2xl p-3 text-sm ${closed ? (r.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-950 dark:text-emerald-100' : 'bg-rose-500/10 text-rose-950 dark:text-rose-100') : 'bg-amber-500/10 text-amber-950 dark:text-amber-100'}`}>
            <p className="mb-1 text-xs font-bold uppercase tracking-wide opacity-80">{a.answer}</p>
            <p className="whitespace-pre-wrap">{closed && r.admin_comment ? trEvent(r.admin_comment, lang) : a.noAnswer}</p>
          </div>

          {data.mine && closed && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.rating ? a.rated : a.rate}</p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n}`} onClick={() => setStars(n)} className="text-amber-500">
                    <Star className={`h-7 w-7 ${n <= stars ? 'fill-current' : ''}`} />
                  </button>
                ))}
                {stars > 0 && stars !== r.rating && (
                  <button type="button" disabled={busy} className={`${btnPrimary} ml-3 !py-1.5 text-xs`} onClick={() => act(() => api(`/api/sys/requests/${r.id}/rate`, { method: 'POST', body: { rating: stars } }), t.saved)}>
                    {a.rateSave}
                  </button>
                )}
              </div>
            </div>
          )}

          {adminActions && isAdmin && !data.mine && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 p-3 text-xs dark:border-white/10">
              <span className="font-bold text-sky-700 dark:text-sky-300">{a.assignTo}:</span>
              <select
                className={`${inputCls} !w-auto !py-1.5 text-xs`}
                value={r.assigned_to ?? ''}
                disabled={busy}
                onChange={(e) => act(() => api(`/api/sys/requests/${r.id}/assign`, { method: 'POST', body: { executorId: e.target.value || null } }), a.assigned)}
              >
                <option value="">{a.assignNone}</option>
                {executors.map((u) => (
                  <option key={u.id} value={u.id}>{u.full_name}{u.role === 'admin' ? ' (admin)' : ''}</option>
                ))}
              </select>
              {r.assigned_name && <Badge tone="sky">{r.assigned_name}</Badge>}
            </div>
          )}

          {adminActions && isStaff && !data.mine && (
            <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-violet-700 dark:text-violet-300">
                  <Sparkles className="h-3.5 w-3.5" /> {a.draft}:
                </span>
                {(['in_progress', 'resolved', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    className="rounded-lg bg-violet-500/10 px-2.5 py-1 font-semibold text-violet-800 hover:bg-violet-500/20 dark:text-violet-200"
                    onClick={async () => {
                      // Черновик только подставляется в поле — отправляет ответ исполнитель
                      setBusy(true);
                      try {
                        const d = await api<{ text: string; source: string }>(`/api/sys/requests/${r.id}/draft`, { method: 'POST', body: { status: st } });
                        setAnswer(d.text);
                        toast('info', `${a.draftReady}${d.source === 'rules' ? ` (${a.aiRules})` : ' · Gemini'}`);
                      } catch (err) {
                        toast('error', (err as ApiError).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {a.draftFor[st]}
                  </button>
                ))}
              </div>
              <Field label={a.answerText}>
                <textarea rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} className={inputCls} />
              </Field>
              <div className="flex flex-wrap gap-2">
                {[
                  ['in_progress', a.takeToWork],
                  ['resolved', a.resolve],
                  ['rejected', a.reject],
                ].map(([s, label]) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy || r.status === s}
                    className={s === 'rejected' ? `${btnDanger} !py-1.5 text-xs` : `${btnGhost} !py-1.5 text-xs`}
                    onClick={() => act(() => api(`/api/sys/requests/${r.id}`, { method: 'PUT', body: { status: s, adminComment: answer } }), `${r.reg_no} → ${STATUS_LABELS[s][lang]}`)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {!data.mine && (
              <button
                type="button"
                disabled={busy}
                className={`${btnGhost} !py-1.5 text-xs ${r.voted ? '!bg-sky-500/15 !text-sky-700 dark:!text-sky-300' : ''}`}
                onClick={() => act(() => api(`/api/sys/requests/${r.id}/vote`, { method: 'POST' }))}
              >
                <ThumbsUp className="h-3.5 w-3.5" /> {r.voted ? a.supported : a.support} · {r.votes}
              </button>
            )}
            {data.mine && r.votes > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <ThumbsUp className="h-3.5 w-3.5" /> {r.votes} {a.supporters}
              </span>
            )}
            {data.mine && r.status === 'review' && onEdit && (
              <button
                type="button"
                className={`${btnGhost} !py-1.5 text-xs`}
                onClick={() => onEdit({ id: r.id, kind: r.kind, category: r.category, district: r.district, address: r.address, description: r.description, lat: r.lat || 0, lng: r.lng || 0, isPublic: r.is_public })}
              >
                <Pencil className="h-3.5 w-3.5" /> {t.edit}
              </button>
            )}
            {(data.mine && r.status === 'review') || isAdmin ? (
              <button
                type="button"
                className={`${btnDanger} !py-1.5 text-xs`}
                onClick={() => {
                  if (!window.confirm(`${a.withdrawConfirm}\n${r.reg_no}`)) return;
                  void act(() => api(`/api/sys/requests/${r.id}`, { method: 'DELETE' }), t.deleted).then(onClose);
                }}
              >
                {isAdmin && !data.mine ? <Trash2 className="h-3.5 w-3.5" /> : <Undo2 className="h-3.5 w-3.5" />} {isAdmin && !data.mine ? t.delete : a.withdraw}
              </button>
            ) : null}
            {onShowOnMap && r.lat && r.lng && (
              <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => onShowOnMap({ id: r.id, lat: r.lat!, lng: r.lng! })}>
                <MapIcon className="h-3.5 w-3.5" /> {a.showOnMap}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {r.lat && r.lng ? (
            <SysMap points={[{ id: r.id, lat: r.lat, lng: r.lng, color: STATUS_COLORS[r.status], title: r.address, radius: 10 }]} focus={{ lat: r.lat, lng: r.lng }} height={200} />
          ) : null}
          <div>
            <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{a.history}</h4>
            <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4 dark:border-white/10">
              {data.events.map((e, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900" style={{ background: STATUS_COLORS[e.status] || '#64748b' }} />
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {STATUS_LABELS[e.status]?.[lang] || e.status}
                    <span className="ml-1.5 font-normal text-slate-400">{fmtDate(e.created_at, lang)}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">{actorLabel(e)}</p>
                  {e.comment && <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">{trEvent(e.comment, lang)}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Modal>
  );
}
