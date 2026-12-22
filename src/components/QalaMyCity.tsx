/**
 * «Менің қалам» — басты беттегі карточка: үй, жұмыс және таңдаулы аялдамалар.
 * «Үйге» бір басқанда Qala Avtobys маршрут жоспары ашылады. Деректер құрылғыда.
 */
import { Briefcase, Bus, Home, LocateFixed, MapPin, MapPinned, Pencil, Plus, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CurrentGeoState } from '../types/qala';
import { useMyPlaces, type MyPlace, type MyStop, type PlaceKind } from '../data/myPlaces';
import { loadPlan, savePlan, savedAgo } from '../data/planCache';
import { useOnline } from '../hooks/useOnline';

type Lang = 'kk' | 'ru' | 'en';

const TR = {
  title: { kk: 'Менің қалам', ru: 'Мой город', en: 'My city' },
  home: { kk: 'Үй', ru: 'Дом', en: 'Home' },
  work: { kk: 'Жұмыс', ru: 'Работа', en: 'Work' },
  goHome: { kk: 'Үйге', ru: 'Домой', en: 'Go home' },
  goWork: { kk: 'Жұмысқа', ru: 'На работу', en: 'To work' },
  addHome: { kk: 'Үй мекенжайын қосу', ru: 'Добавить дом', en: 'Add home' },
  addWork: { kk: 'Жұмыс мекенжайын қосу', ru: 'Добавить работу', en: 'Add work' },
  search: { kk: 'Мекенжай немесе орын…', ru: 'Адрес или место…', en: 'Address or place…' },
  here: { kk: 'Қазір тұрған жерім', ru: 'Где я сейчас', en: 'Where I am now' },
  onMap: { kk: 'Картадан таңдау', ru: 'Выбрать на карте', en: 'Pick on the map' },
  onMapNote: {
    kk: 'Нүктені басып, «Үй ретінде сақтау» таңдаңыз',
    ru: 'Нажмите точку и выберите «Сделать домом» или «работой»',
    en: 'Tap a point, then “Set as home” or “Set as work”',
  },
  cancel: { kk: 'Болдырмау', ru: 'Отмена', en: 'Cancel' },
  remove: { kk: 'Өшіру', ru: 'Убрать', en: 'Remove' },
  change: { kk: 'Өзгерту', ru: 'Изменить', en: 'Change' },
  favStops: { kk: 'Таңдаулы аялдамалар', ru: 'Избранные остановки', en: 'Saved stops' },
  noFav: {
    kk: 'Qala Avtobys-та аялдамаға ★ басып, осында қосыңыз',
    ru: 'Отмечайте ★ остановки в Qala Avtobys, и они появятся здесь',
    en: 'Tap ★ on a stop in Qala Avtobys to keep it here',
  },
  min: { kk: 'мин', ru: 'мин', en: 'min' },
  walk: { kk: 'жаяу', ru: 'пешком', en: 'on foot' },
  local: { kk: 'Тек осы құрылғыда сақталады', ru: 'Хранится только на этом устройстве', en: 'Saved on this device only' },
  offline: { kk: 'Желі жоқ — сақталған деректер', ru: 'Нет сети — сохранённые данные', en: 'Offline — saved data' },
  noNet: { kk: 'желі жоқ', ru: 'без сети', en: 'offline' },
} satisfies Record<string, Record<Lang, string>>;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin' });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

interface PlanLite {
  recommend: 'walk' | 'bus' | 'taxi';
  walkOnlyMin: number;
  estimate: null | { totalMin: number };
}

const TINT = {
  home: { fg: '#0f766e', bg: 'rgba(20,145,138,0.14)' },
  work: { fg: '#a16207', bg: 'rgba(234,179,8,0.18)' },
};

/** «Үйге ~25 мин» — ағымдағы орыннан шамамен уақыт */
function useEta(from: { lat: number; lng: number }, to: MyPlace | null, lang: Lang, online: boolean) {
  const [eta, setEta] = useState('');
  useEffect(() => {
    setEta('');
    if (!to) return;
    let alive = true;
    const text = (p: PlanLite) =>
      p.recommend === 'walk' || !p.estimate ? `~${p.walkOnlyMin} ${TR.min[lang]} ${TR.walk[lang]}` : `~${p.estimate.totalMin} ${TR.min[lang]}`;
    void getJson<PlanLite>(`/api/avtobys/plan?from=${from.lat},${from.lng}&to=${to.lat},${to.lng}`).then((p) => {
      if (!alive) return;
      if (p) {
        savePlan(to, p);
        setEta(text(p));
        return;
      }
      // Желі жоқ — соңғы сақталған уақытты көрсетеміз
      const cached = loadPlan<PlanLite>(to);
      if (cached) setEta(`${text(cached.plan)} · ${TR.noNet[lang]}, ${savedAgo(cached.at, lang)}`);
    });
    return () => {
      alive = false;
    };
  }, [from.lat, from.lng, to?.lat, to?.lng, lang, online]); // eslint-disable-line react-hooks/exhaustive-deps
  return eta;
}

export function MyCityCard({
  lang,
  currentLocation,
  onPlanTo,
  onShowStop,
  onPickOnMap,
}: {
  lang: Lang;
  currentLocation: CurrentGeoState;
  onPlanTo: (p: MyPlace) => void;
  onShowStop: (s: MyStop) => void;
  /** Qala Avtobys картасынан нүкте таңдау */
  onPickOnMap: () => void;
}) {
  const { places, setPlace, toggleStop } = useMyPlaces();
  const [editing, setEditing] = useState<PlaceKind | null>(null);
  const [query, setQuery] = useState('');
  const [suggest, setSuggest] = useState<MyPlace[]>([]);
  const me = { lat: currentLocation.lat, lng: currentLocation.lng };
  const online = useOnline();
  const etaHome = useEta(me, places.home, lang, online);
  const etaWork = useEta(me, places.work, lang, online);

  useEffect(() => {
    const q = query.trim();
    if (!editing || q.length < 2) {
      setSuggest([]);
      return;
    }
    const t = window.setTimeout(() => {
      void getJson<{ results: MyPlace[] }>(`/api/geo/search?q=${encodeURIComponent(q)}`).then((r) => r && setSuggest(r.results.slice(0, 6)));
    }, 300);
    return () => window.clearTimeout(t);
  }, [query, editing]);

  const save = (p: MyPlace) => {
    if (editing) setPlace(editing, p);
    setEditing(null);
    setQuery('');
  };

  const tile = (kind: PlaceKind) => {
    const p = places[kind];
    const Icon = kind === 'home' ? Home : Briefcase;
    const tint = TINT[kind];
    if (!p) {
      return (
        <button
          type="button"
          onClick={() => setEditing(kind)}
          className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-dashed border-slate-900/15 bg-white/35 px-3 py-3 text-left transition hover:bg-white/60 dark:border-white/15 dark:bg-white/5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]" style={{ background: tint.bg, color: tint.fg }}>
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{kind === 'home' ? TR.addHome[lang] : TR.addWork[lang]}</span>
        </button>
      );
    }
    const eta = kind === 'home' ? etaHome : etaWork;
    return (
      <div className="relative flex min-h-[76px] items-stretch rounded-2xl border border-white/80 bg-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-white/5">
        <button type="button" onClick={() => onPlanTo(p)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/50 dark:hover:bg-white/10">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]" style={{ background: tint.bg, color: tint.fg }}>
            <Icon className="h-5 w-5" strokeWidth={1.9} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold text-slate-900 dark:text-slate-50">
              {kind === 'home' ? TR.goHome[lang] : TR.goWork[lang]}
              {eta && <span className="ml-1.5 font-bold text-teal-800 tabular-nums dark:text-teal-300">{eta}</span>}
            </span>
            <span className="block truncate text-[11.5px] text-slate-500 dark:text-slate-400">{p.name}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setEditing(kind)}
          title={TR.change[lang]}
          aria-label={`${TR.change[lang]}: ${kind === 'home' ? TR.home[lang] : TR.work[lang]}`}
          className="flex w-10 shrink-0 items-center justify-center rounded-r-2xl text-slate-400 transition hover:bg-white/60 hover:text-slate-700 dark:hover:bg-white/10"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="liquid-glass rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">
          <MapPin className="h-4 w-4 text-[#0f766e]" /> {TR.title[lang]}
        </h3>
        {online ? (
          <span className="text-[11px] font-semibold text-slate-400">{TR.local[lang]}</span>
        ) : (
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">{TR.offline[lang]}</span>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]" style={{ background: TINT[editing].bg, color: TINT[editing].fg }}>
              {editing === 'home' ? <Home className="h-5 w-5" /> : <Briefcase className="h-5 w-5" />}
            </span>
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`${editing === 'home' ? TR.home[lang] : TR.work[lang]}: ${TR.search[lang]}`}
              className="min-w-0 flex-1 rounded-2xl border border-white/70 bg-white/70 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-teal-700/30 focus:outline-none dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setQuery('');
              }}
              aria-label={TR.cancel[lang]}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/70 bg-white/60 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/70 bg-white/70 dark:border-white/10 dark:bg-white/5">
            <button
              type="button"
              onClick={() => save({ name: currentLocation.address || TR.here[lang], address: 'Астана', lat: currentLocation.lat, lng: currentLocation.lng })}
              className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-white/80 dark:hover:bg-white/10"
            >
              <LocateFixed className="h-4 w-4 shrink-0 text-[#0f766e]" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">{TR.here[lang]}</span>
                <span className="block truncate text-[11px] text-slate-500">{currentLocation.address}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setQuery('');
                onPickOnMap();
              }}
              className="flex w-full items-center gap-2 border-t border-slate-900/5 px-3 py-2.5 text-left hover:bg-white/80 dark:border-white/5 dark:hover:bg-white/10"
            >
              <MapPinned className="h-4 w-4 shrink-0 text-[#0f766e]" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">{TR.onMap[lang]}</span>
                <span className="block truncate text-[11px] text-slate-500">{TR.onMapNote[lang]}</span>
              </span>
            </button>
            {suggest.map((p, i) => (
              <button
                key={`${p.name}-${i}`}
                type="button"
                onClick={() => save(p)}
                className="flex w-full items-start gap-2 border-t border-slate-900/5 px-3 py-2.5 text-left hover:bg-white/80 dark:border-white/5 dark:hover:bg-white/10"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#c2410c]" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{p.name}</span>
                  <span className="block truncate text-[11px] text-slate-500">{p.address}</span>
                </span>
              </button>
            ))}
          </div>
          {places[editing] && (
            <button
              type="button"
              onClick={() => {
                setPlace(editing, null);
                setEditing(null);
                setQuery('');
              }}
              className="px-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {TR.remove[lang]}: {places[editing]?.name}
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {tile('home')}
          {tile('work')}
        </div>
      )}

      <div className="mt-3">
        <p className="mb-1.5 px-1 text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{TR.favStops[lang]}</p>
        {places.stops.length ? (
          <div className="flex flex-wrap gap-1.5">
            {places.stops.map((s) => (
              <span key={s.id} className="inline-flex items-center rounded-full border border-white/80 bg-white/65 text-xs font-bold text-slate-800 dark:border-white/10 dark:bg-white/10 dark:text-slate-100">
                <button type="button" onClick={() => onShowStop(s)} className="flex items-center gap-1.5 py-1.5 pl-2.5">
                  <Bus className="h-3.5 w-3.5 text-[#0f766e]" />
                  {lang === 'kk' && s.nameKk ? s.nameKk : s.name}
                </button>
                <button
                  type="button"
                  onClick={() => toggleStop(s)}
                  aria-label={`${TR.remove[lang]}: ${s.name}`}
                  className="ml-1 rounded-full p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-1.5 px-1 text-xs text-slate-500 dark:text-slate-400">
            <Star className="h-3.5 w-3.5" /> {TR.noFav[lang]}
          </p>
        )}
      </div>
    </div>
  );
}
