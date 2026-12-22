/**
 * Qala Avtobys — Астана аялдамалары (OpenStreetMap) және «қалай жетуге болады».
 * Бағыт нөмірлерінің ашық дерегі жоқ, сондықтан нақты автобус нөмірі мен уақытын
 * Яндекс Карталар / 2ГИС сілтемесі арқылы ұсынамыз.
 */
import L from 'leaflet';
import {
  ArrowRight,
  Briefcase,
  Bus,
  Clock,
  ExternalLink,
  Footprints,
  Home,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CurrentGeoState } from '../types/qala';
import { useMyPlaces } from '../data/myPlaces';
import { loadPlan, savePlan, savedAgo } from '../data/planCache';

type Lang = 'kk' | 'ru' | 'en';
type Tab = 'near' | 'plan' | 'stops';

export interface AvtobysStop {
  id: string;
  name: string;
  nameKk: string;
  named: boolean;
  routes: string;
  lat: number;
  lng: number;
  distanceM?: number;
  walkMin?: number;
  platforms?: number;
}

interface Place {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

interface Plan {
  directM: number;
  walkOnlyMin: number;
  fromStops: AvtobysStop[];
  toStops: AvtobysStop[];
  links: { yandex: string; twoGis: string };
  recommend: 'walk' | 'bus' | 'taxi';
  estimate: null | {
    walkToStopMin: number;
    waitMin: number;
    rideMin: number;
    walkFromStopMin: number;
    totalMin: number;
  };
}

const TR = {
  title: { kk: 'Qala Avtobys', ru: 'Qala Avtobys', en: 'Qala Avtobys' },
  sub: { kk: 'Астана аялдамалары', ru: 'остановок Астаны', en: 'Astana bus stops' },
  near: { kk: 'Жақын маңда', ru: 'Рядом', en: 'Nearby' },
  plan: { kk: 'Қалай жетемін', ru: 'Как доехать', en: 'Trip planner' },
  stops: { kk: 'Аялдамалар', ru: 'Остановки', en: 'Stops' },
  me: { kk: 'Мен осындамын', ru: 'Я здесь', en: 'You are here' },
  refresh: { kk: 'Орнымды анықтау', ru: 'Определить место', en: 'Locate me' },
  walk: { kk: 'жаяу', ru: 'пешком', en: 'on foot' },
  min: { kk: 'мин', ru: 'мин', en: 'min' },
  m: { kk: 'м', ru: 'м', en: 'm' },
  km: { kk: 'км', ru: 'км', en: 'km' },
  none: { kk: 'Жақын жерде аялдама табылмады', ru: 'Рядом остановок не найдено', en: 'No stops nearby' },
  walkRoute: { kk: 'Жаяу маршрут', ru: 'Пешком на карте', en: 'Walk on map' },
  goHere: { kk: 'Осында бару', ru: 'Как доехать сюда', en: 'Get here' },
  from: { kk: 'Қайдан', ru: 'Откуда', en: 'From' },
  to: { kk: 'Қайда', ru: 'Куда', en: 'To' },
  toPh: { kk: 'Мекенжай, орын немесе аялдама…', ru: 'Адрес, место или остановка…', en: 'Address, place or stop…' },
  stopsPh: { kk: 'Аялдама атауы…', ru: 'Название остановки…', en: 'Stop name…' },
  platforms: { kk: 'платформа', ru: 'платф.', en: 'platforms' },
  total: { kk: 'Барлығы', ru: 'Всего', en: 'Total' },
  wait: { kk: 'Автобус күту', ru: 'Ожидание автобуса', en: 'Wait for bus' },
  ride: { kk: 'Автобуспен', ru: 'На автобусе', en: 'By bus' },
  toStop: { kk: 'Аялдамаға дейін', ru: 'До остановки', en: 'To the stop' },
  fromStop: { kk: 'Аялдамадан', ru: 'От остановки', en: 'From the stop' },
  approx: { kk: 'шамамен', ru: 'примерно', en: 'approx.' },
  recWalk: { kk: 'Жаяу жылдамырақ', ru: 'Быстрее пешком', en: 'Faster on foot' },
  recTaxi: { kk: 'Жақын аялдама жоқ — такси ыңғайлы', ru: 'Остановок рядом нет — удобнее такси', en: 'No stops nearby — take a taxi' },
  exact: { kk: 'Автобус нөмірі мен нақты уақыт:', ru: 'Номера автобусов и точное время:', en: 'Bus numbers and live times:' },
  yandex: { kk: 'Яндекс Карталар', ru: 'Яндекс Карты', en: 'Yandex Maps' },
  twoGis: { kk: '2ГИС', ru: '2ГИС', en: '2GIS' },
  noRoutes: {
    kk: 'Астана бағыттарының ашық тізімі жоқ, сондықтан автобус нөмірлерін Яндекс пен 2ГИС көрсетеді.',
    ru: 'Открытого списка маршрутов Астаны нет, поэтому номера автобусов показывают Яндекс Карты и 2ГИС.',
    en: 'Astana has no open route data, so bus numbers come from Yandex Maps and 2GIS.',
  },
  pickTo: { kk: 'Қайда бару керегін таңдаңыз', ru: 'Выберите, куда ехать', en: 'Choose a destination' },
  loading: { kk: 'Жүктелуде…', ru: 'Загрузка…', en: 'Loading…' },
  osm: { kk: 'Деректер: OpenStreetMap', ru: 'Данные: OpenStreetMap', en: 'Data: OpenStreetMap' },
  fav: { kk: 'Таңдаулыға', ru: 'В избранное', en: 'Save stop' },
  faved: { kk: 'Таңдаулыда', ru: 'В избранном', en: 'Saved' },
  setHome: { kk: 'Үй ретінде сақтау', ru: 'Сделать домом', en: 'Set as home' },
  setWork: { kk: 'Жұмыс ретінде сақтау', ru: 'Сделать работой', en: 'Set as work' },
  isHome: { kk: 'Бұл — үйіңіз', ru: 'Это ваш дом', en: 'Your home' },
  isWork: { kk: 'Бұл — жұмысыңыз', ru: 'Это ваша работа', en: 'Your work' },
  live: { kk: 'Келу уақыты · 2ГИС', ru: 'Время прибытия · 2ГИС', en: 'Arrivals · 2GIS' },
  liveNote: {
    kk: 'Астанада автобустардың нақты уақыты ашық дерек ретінде жоқ, сондықтан 2ГИС-те ашамыз',
    ru: 'Живого открытого источника времени прибытия в Астане нет, поэтому открываем 2ГИС',
    en: 'Astana has no open live arrival data, so this opens 2GIS',
  },
  tapMap: { kk: 'Немесе картадағы нүктені басыңыз', ru: 'Или нажмите точку на карте', en: 'Or tap a point on the map' },
  homeShort: { kk: 'Үйге', ru: 'Домой', en: 'Home' },
  workShort: { kk: 'Жұмысқа', ru: 'На работу', en: 'To work' },
  recent: { kk: 'Соңғы маршруттар', ru: 'Недавние маршруты', en: 'Recent trips' },
  clear: { kk: 'Тазалау', ru: 'Очистить', en: 'Clear' },
  savedPlan: { kk: 'Желі жоқ — соңғы сақталған маршрут', ru: 'Нет сети — последний сохранённый маршрут', en: 'Offline — last saved route' },
  noPlanOffline: {
    kk: 'Маршрут құрылмады. Желіні тексеріңіз — үй мен жұмысқа маршрут бір рет ашылса, желісіз де көрінеді.',
    ru: 'Маршрут не построен. Проверьте сеть — маршрут домой и на работу, открытый хоть раз, виден и без сети.',
    en: 'No route. Check the connection — a route home or to work you opened once is shown offline too.',
  },
} satisfies Record<string, Record<Lang, string>>;

const fmtDist = (m: number, lang: Lang) =>
  m < 1000 ? `${m} ${TR.m[lang]}` : `${(m / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',')} ${TR.km[lang]}`;

const stopName = (s: AvtobysStop, lang: Lang) => (lang === 'kk' && s.nameKk ? s.nameKk : s.name);

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin' });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/* ---------------- карта ---------------- */
function AvtobysMap({
  me,
  stops,
  selectedId,
  dest,
  onPick,
  onMapClick,
}: {
  me: { lat: number; lng: number };
  stops: AvtobysStop[];
  selectedId: string | null;
  dest: Place | null;
  onPick: (s: AvtobysStop) => void;
  /** «Қалай жетемін» бетінде картаны басу — сол нүкте мақсат болады */
  onMapClick?: (lat: number, lng: number) => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const map = L.map(boxRef.current, { zoomControl: false, attributionControl: true }).setView([me.lat, me.lng], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // карта бір рет жасалады
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const pts: L.LatLngExpression[] = [[me.lat, me.lng]];
    L.circleMarker([me.lat, me.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#0284c7', fillOpacity: 1 })
      .bindTooltip('●', { permanent: false })
      .addTo(layer);
    for (const s of stops) {
      const sel = s.id === selectedId;
      const mk = L.circleMarker([s.lat, s.lng], {
        radius: sel ? 9 : 6,
        color: '#fff',
        weight: 2,
        fillColor: sel ? '#ea580c' : '#0f766e',
        fillOpacity: 1,
      })
        .bindTooltip(s.name, { direction: 'top', offset: [0, -6] })
        .on('click', () => onPick(s))
        .addTo(layer);
      if (sel) mk.openTooltip();
      pts.push([s.lat, s.lng]);
    }
    if (dest) {
      L.circleMarker([dest.lat, dest.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#be123c', fillOpacity: 1 })
        .bindTooltip(dest.name, { permanent: true, direction: 'top', offset: [0, -8] })
        .addTo(layer);
      L.polyline(
        [
          [me.lat, me.lng],
          [dest.lat, dest.lng],
        ],
        { color: '#64748b', weight: 2, dashArray: '6 6' },
      ).addTo(layer);
      pts.push([dest.lat, dest.lng]);
    }
    const sel = stops.find((s) => s.id === selectedId);
    if (sel && !dest) map.setView([sel.lat, sel.lng], Math.max(map.getZoom(), 16));
    else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [28, 28], maxZoom: 16 });
    else map.setView([me.lat, me.lng], 15);
  }, [me.lat, me.lng, stops, selectedId, dest, onPick]);

  return (
    <div
      ref={boxRef}
      className={`h-64 w-full overflow-hidden rounded-3xl sm:h-80 ${onMapClick ? 'cursor-crosshair' : ''}`}
      aria-label="Карта остановок"
    />
  );
}

/* ---------------- аялдама жолы ---------------- */
function StopRow({
  s,
  lang,
  active,
  onSelect,
  actions,
}: {
  s: AvtobysStop;
  lang: Lang;
  active: boolean;
  onSelect: () => void;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border px-3 py-2.5 transition ${
        active ? 'border-orange-300 bg-orange-50/80 dark:border-orange-400/40 dark:bg-orange-500/10' : 'border-white/70 bg-white/60 dark:border-white/10 dark:bg-white/5'
      }`}
    >
      <button type="button" onClick={onSelect} className="flex w-full items-center gap-3 text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
          <Bus className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">{stopName(s, lang)}</span>
          <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">
            {s.distanceM != null && (
              <>
                {fmtDist(s.distanceM, lang)} · <Footprints className="inline h-3 w-3" /> {s.walkMin} {TR.min[lang]}
              </>
            )}
            {s.platforms && s.platforms > 1 ? ` · ${s.platforms} ${TR.platforms[lang]}` : ''}
            {s.routes ? ` · № ${s.routes}` : ''}
          </span>
        </span>
      </button>
      {active && actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const chip =
  'inline-flex items-center gap-1.5 rounded-xl border border-white/80 bg-white/70 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-100';

/* ================= негізгі модуль ================= */
export function QalaAvtobysModule({
  lang,
  currentLocation,
  isDetectingLocation,
  onRefreshLocation,
  onOpenOnMap,
  initialDest,
}: {
  lang: Lang;
  currentLocation: CurrentGeoState;
  isDetectingLocation?: boolean;
  onRefreshLocation: () => void;
  onOpenOnMap: (name: string, address: string, lat: number, lng: number) => void;
  /** басты беттен «Үйге» / «Жұмысқа» — бірден маршрут жоспары ашылады */
  initialDest?: { place: Place | null; seq: number } | null;
}) {
  const { places, setPlace, toggleStop, isFavStop, addRecent, clearRecent } = useMyPlaces();
  const [tab, setTab] = useState<Tab>('near');
  const [total, setTotal] = useState<number | null>(null);
  const [nearStops, setNearStops] = useState<AvtobysStop[]>([]);
  const [nearLoading, setNearLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const [stopQuery, setStopQuery] = useState('');
  const [stopResults, setStopResults] = useState<AvtobysStop[]>([]);

  const [toQuery, setToQuery] = useState('');
  const [toSuggest, setToSuggest] = useState<Place[]>([]);
  const [dest, setDest] = useState<Place | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planSavedAt, setPlanSavedAt] = useState<number | null>(null);

  const me = useMemo(() => ({ lat: currentLocation.lat, lng: currentLocation.lng }), [currentLocation.lat, currentLocation.lng]);

  // жақын аялдамалар
  useEffect(() => {
    let alive = true;
    setNearLoading(true);
    void getJson<{ stops: AvtobysStop[]; total: number }>(`/api/avtobys/near?lat=${me.lat}&lng=${me.lng}&limit=10`).then((r) => {
      if (!alive) return;
      setNearLoading(false);
      if (r) {
        setNearStops(r.stops);
        setTotal(r.total);
      }
    });
    return () => {
      alive = false;
    };
  }, [me.lat, me.lng]);

  // аялдама іздеу
  useEffect(() => {
    const q = stopQuery.trim();
    if (q.length < 2) {
      setStopResults([]);
      return;
    }
    const t = window.setTimeout(() => {
      void getJson<{ stops: AvtobysStop[] }>(`/api/avtobys/stops?q=${encodeURIComponent(q)}&lat=${me.lat}&lng=${me.lng}&limit=30`).then(
        (r) => r && setStopResults(r.stops),
      );
    }, 250);
    return () => window.clearTimeout(t);
  }, [stopQuery, me.lat, me.lng]);

  // «қайда» ұсыныстары
  useEffect(() => {
    const q = toQuery.trim();
    if (q.length < 2 || (dest && dest.name === q)) {
      setToSuggest([]);
      return;
    }
    const t = window.setTimeout(() => {
      void getJson<{ results: Place[] }>(`/api/geo/search?q=${encodeURIComponent(q)}`).then((r) => r && setToSuggest(r.results.slice(0, 7)));
    }, 300);
    return () => window.clearTimeout(t);
  }, [toQuery, dest]);

  // маршрут жоспары
  useEffect(() => {
    if (!dest) {
      setPlan(null);
      return;
    }
    let alive = true;
    setPlanLoading(true);
    void getJson<Plan>(`/api/avtobys/plan?from=${me.lat},${me.lng}&to=${dest.lat},${dest.lng}`).then((r) => {
      if (!alive) return;
      setPlanLoading(false);
      if (r) {
        savePlan(dest, r);
        setPlan(r);
        setPlanSavedAt(null);
        return;
      }
      // Желі жоқ — осы орынға соңғы құрылған маршрут
      const cached = loadPlan<Plan>(dest);
      setPlan(cached ? cached.plan : null);
      setPlanSavedAt(cached ? cached.at : null);
    });
    return () => {
      alive = false;
    };
  }, [dest, me.lat, me.lng]);

  const goTo = useCallback(
    (p: Place) => {
      setDest(p);
      setToQuery(p.name);
      setToSuggest([]);
      setTab('plan');
      addRecent(p);
    },
    [addRecent],
  );

  useEffect(() => {
    if (!initialDest) return;
    if (initialDest.place) goTo(initialDest.place);
    else {
      // «Картадан таңдау»: жоспар беті ашылады, нүктені картадан басады
      setDest(null);
      setToQuery('');
      setTab('plan');
    }
  }, [initialDest?.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  const pointName = lang === 'kk' ? 'Картадағы нүкте' : lang === 'en' ? 'Point on the map' : 'Точка на карте';
  const onMapClick = useCallback(
    (lat: number, lng: number) => goTo({ name: pointName, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng }),
    [goTo, pointName],
  );

  const pick = useCallback((s: AvtobysStop) => setSelected((cur) => (cur === s.id ? null : s.id)), []);
  const samePlace = (a: { lat: number; lng: number } | null, b: { lat: number; lng: number } | null) =>
    !!a && !!b && Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lng - b.lng) < 1e-5;

  const mapStops =
    tab === 'near' ? nearStops : tab === 'stops' ? stopResults : plan ? [...plan.fromStops.slice(0, 1), ...plan.toStops.slice(0, 1)] : nearStops.slice(0, 5);

  const stopActions = (s: AvtobysStop) => (
    <>
      <button type="button" className={chip} onClick={() => onOpenOnMap(`Остановка «${s.name}»`, 'Астана', s.lat, s.lng)}>
        <Navigation className="h-3.5 w-3.5" /> {TR.walkRoute[lang]}
      </button>
      <button type="button" className={chip} onClick={() => goTo({ name: stopName(s, lang), address: 'Астана', lat: s.lat, lng: s.lng })}>
        <ArrowRight className="h-3.5 w-3.5" /> {TR.goHere[lang]}
      </button>
      <a
        className={chip}
        href={`https://2gis.kz/astana/geo/${s.lng.toFixed(6)}%2C${s.lat.toFixed(6)}`}
        target="_blank"
        rel="noopener noreferrer"
        title={TR.liveNote[lang]}
      >
        <Clock className="h-3.5 w-3.5" /> {TR.live[lang]}
      </a>
      <button type="button" className={chip} aria-pressed={isFavStop(s.id)} onClick={() => toggleStop(s)}>
        <Star className={`h-3.5 w-3.5 ${isFavStop(s.id) ? 'fill-[#a16207] text-[#a16207]' : ''}`} /> {isFavStop(s.id) ? TR.faved[lang] : TR.fav[lang]}
      </button>
    </>
  );

  const tabs: Array<{ id: Tab; label: string; icon: typeof Bus }> = [
    { id: 'near', label: TR.near[lang], icon: LocateFixed },
    { id: 'plan', label: TR.plan[lang], icon: Navigation },
    { id: 'stops', label: TR.stops[lang], icon: Search },
  ];

  return (
    <div className="space-y-4" translate="no">
      {/* тақырып */}
      <div className="liquid-glass rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-lg">
            <Bus className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-50">{TR.title[lang]}</h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {total != null ? `${total.toLocaleString('ru-RU')} ${TR.sub[lang]}` : TR.sub[lang]} · {TR.osm[lang]}
            </p>
          </div>
          <button type="button" onClick={onRefreshLocation} className={chip} disabled={isDetectingLocation}>
            <LocateFixed className={`h-3.5 w-3.5 ${isDetectingLocation ? 'animate-spin' : ''}`} /> {TR.refresh[lang]}
          </button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-slate-600 dark:text-slate-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" /> {TR.me[lang]}: {currentLocation.address}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-white/50 p-1 dark:bg-white/5">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition sm:text-sm ${
                  tab === t.id ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-slate-950' : 'text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="liquid-glass rounded-3xl p-2 lg:order-2">
          <AvtobysMap
            me={me}
            stops={mapStops}
            selectedId={selected}
            dest={tab === 'plan' ? dest : null}
            onPick={pick}
            onMapClick={tab === 'plan' ? onMapClick : undefined}
          />
        </div>

        <div className="space-y-2 lg:order-1">
          {tab === 'near' && (
            <>
              {nearLoading && <p className="px-2 text-sm text-slate-500">{TR.loading[lang]}</p>}
              {!nearLoading && !nearStops.length && <p className="liquid-glass rounded-2xl p-4 text-sm text-slate-500">{TR.none[lang]}</p>}
              {nearStops.map((s) => (
                <StopRow key={s.id} s={s} lang={lang} active={selected === s.id} onSelect={() => pick(s)} actions={stopActions(s)} />
              ))}
            </>
          )}

          {tab === 'stops' && (
            <>
              <label className="relative block">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={stopQuery}
                  onChange={(e) => setStopQuery(e.target.value)}
                  placeholder={TR.stopsPh[lang]}
                  autoFocus
                  className="w-full rounded-2xl border border-white/70 bg-white/70 py-3 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-teal-700/30 focus:outline-none dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
                />
              </label>
              {stopResults.map((s) => (
                <StopRow key={s.id} s={s} lang={lang} active={selected === s.id} onSelect={() => pick(s)} actions={stopActions(s)} />
              ))}
            </>
          )}

          {tab === 'plan' && (
            <div className="liquid-glass space-y-3 rounded-3xl p-4">
              <div className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5 text-sm dark:bg-white/5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-600" />
                <span className="text-xs font-bold text-slate-500">{TR.from[lang]}</span>
                <span className="truncate text-slate-800 dark:text-slate-100">{currentLocation.address}</span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-rose-700" />
                <input
                  type="text"
                  value={toQuery}
                  onChange={(e) => {
                    setToQuery(e.target.value);
                    if (dest && e.target.value !== dest.name) setDest(null);
                  }}
                  placeholder={`${TR.to[lang]}: ${TR.toPh[lang]}`}
                  className="w-full rounded-2xl border border-white/70 bg-white/70 py-3 pr-9 pl-8 text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-teal-700/30 focus:outline-none dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
                />
                {toQuery && (
                  <button
                    type="button"
                    aria-label="Очистить"
                    onClick={() => {
                      setToQuery('');
                      setDest(null);
                    }}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:bg-white/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                {toSuggest.length > 0 && (
                  <div className="absolute inset-x-0 top-full z-[500] mt-1 overflow-hidden rounded-2xl border border-white/70 bg-white/95 shadow-xl dark:border-white/10 dark:bg-slate-900/95">
                    {toSuggest.map((p, i) => (
                      <button
                        key={`${p.name}-${i}`}
                        type="button"
                        onClick={() => goTo(p)}
                        className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{p.name}</span>
                          <span className="block truncate text-[11px] text-slate-500">{p.address}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!dest && <p className="px-1 text-sm text-slate-500 dark:text-slate-400">{TR.pickTo[lang]}. {TR.tapMap[lang]}</p>}
              {!dest && (places.home || places.work || places.recent.length > 0) && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-2">
                    {places.home && (
                      <button type="button" className={chip} onClick={() => places.home && goTo(places.home)}>
                        <Home className="h-3.5 w-3.5 text-[#0f766e]" /> {TR.homeShort[lang]}
                      </button>
                    )}
                    {places.work && (
                      <button type="button" className={chip} onClick={() => places.work && goTo(places.work)}>
                        <Briefcase className="h-3.5 w-3.5 text-[#a16207]" /> {TR.workShort[lang]}
                      </button>
                    )}
                  </div>
                  {places.recent.length > 0 && (
                    <div className="overflow-hidden rounded-2xl border border-white/70 bg-white/60 dark:border-white/10 dark:bg-white/5">
                      <div className="flex items-center justify-between px-3 pt-2 pb-1">
                        <span className="text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase">{TR.recent[lang]}</span>
                        <button type="button" onClick={clearRecent} className="text-[11px] font-bold text-slate-400 hover:text-slate-700">
                          {TR.clear[lang]}
                        </button>
                      </div>
                      {places.recent.map((p, i) => (
                        <button
                          key={`${p.lat}-${p.lng}-${i}`}
                          type="button"
                          onClick={() => goTo(p)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/70 dark:hover:bg-white/10"
                        >
                          <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{p.name}</span>
                            <span className="block truncate text-[11px] text-slate-500">{p.address}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {dest && (
                <div className="flex flex-wrap gap-2">
                  {samePlace(places.home, dest) ? (
                    <span className={`${chip} cursor-default`}>
                      <Home className="h-3.5 w-3.5 text-[#0f766e]" /> {TR.isHome[lang]}
                    </span>
                  ) : (
                    <button type="button" className={chip} onClick={() => setPlace('home', dest)}>
                      <Home className="h-3.5 w-3.5" /> {TR.setHome[lang]}
                    </button>
                  )}
                  {samePlace(places.work, dest) ? (
                    <span className={`${chip} cursor-default`}>
                      <Briefcase className="h-3.5 w-3.5 text-[#a16207]" /> {TR.isWork[lang]}
                    </span>
                  ) : (
                    <button type="button" className={chip} onClick={() => setPlace('work', dest)}>
                      <Briefcase className="h-3.5 w-3.5" /> {TR.setWork[lang]}
                    </button>
                  )}
                </div>
              )}
              {dest && planLoading && <p className="px-1 text-sm text-slate-500">{TR.loading[lang]}</p>}

              {dest && !plan && !planLoading && (
                <p className="rounded-2xl bg-amber-500/10 px-3 py-2.5 text-sm font-semibold text-amber-900 dark:text-amber-200">{TR.noPlanOffline[lang]}</p>
              )}
              {dest && plan && !planLoading && (
                <div className="space-y-3">
                  {planSavedAt && (
                    <p className="rounded-2xl bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                      {TR.savedPlan[lang]} · {savedAgo(planSavedAt, lang)}
                    </p>
                  )}
                  {plan.recommend === 'walk' && (
                    <div className="rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
                      <Footprints className="mr-1.5 inline h-4 w-4" />
                      {TR.recWalk[lang]}: ~{plan.walkOnlyMin} {TR.min[lang]} · {fmtDist(plan.directM, lang)}
                    </div>
                  )}
                  {plan.recommend === 'taxi' && (
                    <div className="rounded-2xl bg-amber-50 px-3 py-2.5 text-sm font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{TR.recTaxi[lang]}</div>
                  )}
                  {plan.estimate && plan.fromStops[0] && plan.toStops[0] && (
                    <ol className="space-y-0">
                      {[
                        { icon: Footprints, title: `${TR.toStop[lang]} «${stopName(plan.fromStops[0], lang)}»`, min: plan.estimate.walkToStopMin, note: fmtDist(plan.fromStops[0].distanceM ?? 0, lang) },
                        { icon: Clock, title: TR.wait[lang], min: plan.estimate.waitMin, note: TR.approx[lang] },
                        { icon: Bus, title: `${TR.ride[lang]} → «${stopName(plan.toStops[0], lang)}»`, min: plan.estimate.rideMin, note: TR.approx[lang] },
                        { icon: Footprints, title: `${TR.fromStop[lang]} → ${dest.name}`, min: plan.estimate.walkFromStopMin, note: fmtDist(plan.toStops[0].distanceM ?? 0, lang) },
                      ].map((st, i) => {
                        const Icon = st.icon;
                        return (
                          <li key={i} className="flex items-center gap-3 border-l-2 border-dashed border-slate-300 py-1.5 pl-3 dark:border-slate-600">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/80 text-slate-700 dark:bg-white/10 dark:text-slate-200">
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{st.title}</span>
                              <span className="block text-[11px] text-slate-500">{st.note}</span>
                            </span>
                            <span className="text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">
                              {st.min} {TR.min[lang]}
                            </span>
                          </li>
                        );
                      })}
                      <li className="flex items-center justify-between rounded-2xl bg-slate-900 px-3 py-2.5 text-white dark:bg-orange-500 dark:text-slate-950">
                        <span className="text-sm font-bold">
                          {TR.total[lang]} ({TR.approx[lang]})
                        </span>
                        <span className="font-display text-lg font-extrabold tabular-nums">
                          ~{plan.estimate.totalMin} {TR.min[lang]}
                        </span>
                      </li>
                    </ol>
                  )}
                  <div className="space-y-2 rounded-2xl bg-white/60 p-3 dark:bg-white/5">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{TR.exact[lang]}</p>
                    <div className="flex flex-wrap gap-2">
                      <a href={plan.links.yandex} target="_blank" rel="noopener noreferrer" className={chip}>
                        <ExternalLink className="h-3.5 w-3.5" /> {TR.yandex[lang]}
                      </a>
                      <a href={plan.links.twoGis} target="_blank" rel="noopener noreferrer" className={chip}>
                        <ExternalLink className="h-3.5 w-3.5" /> {TR.twoGis[lang]}
                      </a>
                    </div>
                    <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">{TR.noRoutes[lang]}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
