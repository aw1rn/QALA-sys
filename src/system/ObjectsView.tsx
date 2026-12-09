import { Clock, LocateFixed, MapPin, Pencil, Phone, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, api } from './api';
import type { CityObject } from './api';
import { useSys } from './context';
import { OBJECT_CATEGORY_LABELS } from './i18n';
import type { SysLang } from './i18n';
import { SysMap, escapeHtml } from './SysMap';
import { Badge, CHART_COLORS, Field, Modal, btnDanger, btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

export const OBJ_CATS = Object.keys(OBJECT_CATEGORY_LABELS);
export const catColor = (c: string) => CHART_COLORS[Math.max(0, OBJ_CATS.indexOf(c)) % CHART_COLORS.length];

const objectHtml = (o: CityObject, lang: SysLang, districtName: (id: string) => string) =>
  `<div style="font-family:inherit;min-width:180px"><b>${escapeHtml(o.name)}</b><br/><span style="color:#64748b">${escapeHtml(OBJECT_CATEGORY_LABELS[o.category]?.[lang] || o.category)} · ${escapeHtml(districtName(o.district))}</span>${
    o.address ? `<br/>📍 ${escapeHtml(o.address)}` : ''
  }${o.hours ? `<br/>🕑 ${escapeHtml(o.hours)}` : ''}${o.phone ? `<br/>📞 ${escapeHtml(o.phone)}` : ''}${o.rating ? `<br/>★ ${o.rating}` : ''}<br/><span style="color:#94a3b8">${escapeHtml(o.description || '')}</span></div>`;

export function ObjectsView({ mode }: { mode: 'map' | 'search' }) {
  const { t, lang, user, districts, districtName, go, focusObjectId } = useSys();
  const toast = useToast();
  const [all, setAll] = useState<CityObject[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [district, setDistrict] = useState('');
  const [sort, setSort] = useState<'name' | 'distance' | 'rating'>(mode === 'search' ? 'distance' : 'name');
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<CityObject | null>(null);
  const [editing, setEditing] = useState<Partial<CityObject> | null>(null);
  const isAdmin = user.role === 'admin';

  const load = useCallback(
    async (log = false) => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category) params.set('category', category);
      if (district) params.set('district', district);
      params.set('sort', sort);
      if (geo) {
        params.set('lat', String(geo.lat));
        params.set('lng', String(geo.lng));
      }
      if (log) params.set('log', '1');
      try {
        const r = await api<{ objects: CityObject[] }>(`/api/sys/objects?${params}`);
        setAll(r.objects);
        return r.objects;
      } catch (e) {
        toast('error', (e as ApiError).message);
        return [];
      }
    },
    [q, category, district, sort, geo, toast]
  );

  // сүзгілер өзгергенде автоматты жаңарту (іздеу мәтіні — тек жіберілгенде)
  useEffect(() => {
    void load();
  }, [category, district, sort, geo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (focusObjectId && all.length) {
      const o = all.find((x) => x.id === focusObjectId);
      if (o) setSelected(o);
    }
  }, [focusObjectId, all]);

  const locate = () => {
    if (!navigator.geolocation) return toast('warning', 'Geolocation API жоқ');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo({ lat: p.coords.latitude, lng: p.coords.longitude });
        setSort('distance');
      },
      () => toast('warning', lang === 'kk' ? 'Геопозиция рұқсат етілмеді — профильдегі аудан орталығы қолданылады' : 'Нет доступа к геопозиции — используется центр района из профиля')
    );
  };

  const points = useMemo(
    () => all.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng, color: catColor(o.category), title: o.name, html: objectHtml(o, lang, districtName) })),
    [all, lang, districtName]
  );

  const submitSearch = async (e: FormEvent) => {
    e.preventDefault();
    const found = await load(true);
    toast('info', `${t.found}: ${found.length}`);
  };

  const remove = async (o: CityObject) => {
    if (!window.confirm(`${t.confirmDelete}\n${o.name}`)) return;
    try {
      await api(`/api/sys/objects/${o.id}`, { method: 'DELETE' });
      toast('success', t.deleted);
      setSelected(null);
      void load();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };

  const filters = (
    <form onSubmit={submitSearch} className={`${card} space-y-3`}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPlaceholder} className={`${inputCls} pl-9`} />
        </div>
        <button type="submit" className={btnPrimary}>
          <Search className="h-4 w-4" /> {t.search}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} aria-label={t.category}>
          <option value="">{t.allCategories}</option>
          {OBJ_CATS.map((c) => (
            <option key={c} value={c}>{OBJECT_CATEGORY_LABELS[c][lang]}</option>
          ))}
        </select>
        <select value={district} onChange={(e) => setDistrict(e.target.value)} className={inputCls} aria-label={t.district}>
          <option value="">{t.allDistricts}</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>{lang === 'kk' ? d.kk : d.ru}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={inputCls} aria-label={t.sortBy}>
          <option value="name">{t.sortName}</option>
          <option value="distance">{t.sortDistance}</option>
          <option value="rating">{t.sortRating}</option>
        </select>
        <button type="button" onClick={locate} className={`${btnGhost} ${geo ? '!bg-emerald-500/15 !text-emerald-700 dark:!text-emerald-300' : ''}`}>
          <LocateFixed className="h-4 w-4" /> {t.useMyLocation}
        </button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {t.found}: <b className="tabular-nums">{all.length}</b> · {t.demoDataNote}
      </p>
    </form>
  );

  const infoCard = (o: CityObject) => (
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">{o.name}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="sky">{OBJECT_CATEGORY_LABELS[o.category]?.[lang]}</Badge>
            <Badge>{districtName(o.district)}</Badge>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2 py-1 text-sm font-bold text-amber-700 dark:text-amber-300">
          <Star className="h-3.5 w-3.5 fill-current" /> {o.rating || '—'}
        </span>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
        <div className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span><span className="sr-only">{t.address}: </span>{o.address || '—'}</span></div>
        <div className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span><span className="sr-only">{t.hours}: </span>{o.hours || '—'}</span></div>
        <div className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span><span className="sr-only">{t.contact}: </span>{o.phone ? <a className="text-sky-700 hover:underline dark:text-sky-400" href={`tel:${o.phone.replace(/\s/g, '')}`}>{o.phone}</a> : '—'}</span></div>
        {o.distanceKm !== undefined && <p className="text-xs text-slate-500">{t.distance}: {o.distanceKm} {t.km}</p>}
        {o.description && <p className="text-xs text-slate-500">{o.description}</p>}
      </dl>
      {isAdmin && (
        <div className="mt-3 flex gap-2">
          <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => setEditing(o)}>
            <Pencil className="h-3.5 w-3.5" /> {t.edit}
          </button>
          <button type="button" className={`${btnDanger} !py-1.5 text-xs`} onClick={() => remove(o)}>
            <Trash2 className="h-3.5 w-3.5" /> {t.delete}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {filters}
      {mode === 'map' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
          <div className={`${card} !p-2`}>
            <SysMap points={points} focus={selected} onSelect={(id) => setSelected(all.find((o) => o.id === id) || null)} height={520} />
            <div className="flex flex-wrap gap-3 px-2 pt-2 text-xs text-slate-600 dark:text-slate-300">
              {OBJ_CATS.map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: catColor(c) }} />
                  {OBJECT_CATEGORY_LABELS[c][lang]}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {isAdmin && (
              <button type="button" className={`${btnPrimary} w-full`} onClick={() => setEditing({ category: 'park', rating: 4.5, district: '' })}>
                <Plus className="h-4 w-4" /> {t.add}
              </button>
            )}
            {selected ? infoCard(selected) : <div className={`${card} text-sm text-slate-500`}>{lang === 'kk' ? 'Ақпаратты көру үшін картадағы нысанды таңдаңыз' : 'Выберите объект на карте, чтобы увидеть информацию'}</div>}
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {all.slice(0, 120).map((o) => (
            <li key={o.id} className={`${card} !p-4`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{o.name}</p>
                  <p className="text-xs text-slate-500">{OBJECT_CATEGORY_LABELS[o.category]?.[lang]} · {districtName(o.district)}</p>
                </div>
                {o.rating > 0 && <span className="shrink-0 text-xs font-bold text-amber-600">★ {o.rating}</span>}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{o.address || '—'}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{o.distanceKm} {t.km}</span>
                <button type="button" className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400" onClick={() => go('map', { focusObjectId: o.id })}>
                  {t.showOnMap} →
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ObjectForm
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={(o) => {
            setEditing(null);
            setSelected(o);
            void load();
          }}
        />
      )}
    </div>
  );
}

export function ObjectForm({ value, onClose, onSaved }: { value: Partial<CityObject>; onClose: () => void; onSaved: (o: CityObject) => void }) {
  const { t, lang, districts } = useSys();
  const toast = useToast();
  const [f, setF] = useState<Partial<CityObject>>({ name: '', address: '', hours: '', phone: '', description: '', ...value });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CityObject>(k: K, v: CityObject[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!f.name || f.name.trim().length < 2) er.name = t.emptyField;
    if (!f.category) er.category = t.emptyField;
    if (!f.lat || !f.lng) er.lat = t.clickMapToSet;
    setErrors(er);
    if (Object.keys(er).length) return toast('warning', Object.values(er)[0]);
    setBusy(true);
    try {
      const r = await api<{ object: CityObject }>(f.id ? `/api/sys/objects/${f.id}` : '/api/sys/objects', { method: f.id ? 'PUT' : 'POST', body: f });
      toast('success', t.saved);
      onSaved(r.object);
    } catch (err) {
      const ae = err as ApiError;
      if (ae.field) setErrors({ [ae.field]: ae.message });
      toast('error', ae.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={f.id ? `${t.edit}: ${value.name}` : `${t.add} — ${t.objectForm}`} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label={t.objectName} error={errors.name} required>
            <input value={f.name || ''} onChange={(e) => set('name', e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.category} error={errors.category} required>
              <select value={f.category || ''} onChange={(e) => set('category', e.target.value)} className={inputCls}>
                <option value="">—</option>
                {OBJ_CATS.map((c) => (
                  <option key={c} value={c}>{OBJECT_CATEGORY_LABELS[c][lang]}</option>
                ))}
              </select>
            </Field>
            <Field label={t.district}>
              <select value={f.district || ''} onChange={(e) => set('district', e.target.value)} className={inputCls}>
                <option value="">auto</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>{lang === 'kk' ? d.kk : d.ru}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t.address}>
            <input value={f.address || ''} onChange={(e) => set('address', e.target.value)} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.hours}>
              <input value={f.hours || ''} onChange={(e) => set('hours', e.target.value)} className={inputCls} placeholder="Mo-Fr 09:00-18:00" />
            </Field>
            <Field label={t.contact}>
              <input value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} className={inputCls} placeholder="+7 7172 …" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t.latitude} error={errors.lat}>
              <input type="number" step="0.000001" value={f.lat ?? ''} onChange={(e) => set('lat', Number(e.target.value))} className={inputCls} />
            </Field>
            <Field label={t.longitude}>
              <input type="number" step="0.000001" value={f.lng ?? ''} onChange={(e) => set('lng', Number(e.target.value))} className={inputCls} />
            </Field>
            <Field label={t.rating} error={errors.rating}>
              <input type="number" min={1} max={5} step={0.1} value={f.rating ?? 4} onChange={(e) => set('rating', Number(e.target.value))} className={inputCls} />
            </Field>
          </div>
          <Field label={t.description}>
            <textarea rows={2} value={f.description || ''} onChange={(e) => set('description', e.target.value)} className={inputCls} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{t.save}</button>
            <button type="button" className={btnGhost} onClick={onClose}>{t.cancel}</button>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">{t.clickMapToSet}</p>
          <SysMap points={[]} height={380} picked={f.lat && f.lng ? { lat: f.lat, lng: f.lng } : null} focus={value.lat && value.lng ? { lat: value.lat, lng: value.lng } : null} onPick={(lat, lng) => setF((x) => ({ ...x, lat, lng }))} />
        </div>
      </form>
    </Modal>
  );
}
