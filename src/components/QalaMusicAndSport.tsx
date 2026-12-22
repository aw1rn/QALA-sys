import {
  Activity,
  Bike,
  CalendarPlus,
  ExternalLink,
  RefreshCw,
  Leaf,
  MapPin,
  Ticket,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getUiLang } from '../i18n';

// QALA Music (Яндекс Музыка + радио Казахстана) — отдельный модуль, перенесён из «Толқын»
export { QalaMusicModule } from './music/QalaMusic';

const SPORT_ROUTES = [
  {
    id: 'sport-triathlon',
    name: 'Триатлон Парк Астана',
    type: 'Бег и велодорожка',
    distanceKm: 6.4,
    durationMin: 35,
    calories: 420,
    ecoPoints: 65,
    address: 'пр. Бауыржана Момышулы',
    lat: 51.1404,
    lng: 71.4648,
  },
  {
    id: 'sport-botanical',
    name: 'Ботанический сад · Большой круг',
    type: 'Пробежка и ходьба',
    distanceKm: 4.8,
    durationMin: 28,
    calories: 310,
    ecoPoints: 50,
    address: 'пр. Кабанбай батыра, 41',
    lat: 51.1066,
    lng: 71.4163,
  },
  {
    id: 'sport-yesil',
    name: 'Набережная реки Есиль',
    type: 'Велосипед / Самокат',
    distanceKm: 9.2,
    durationMin: 40,
    calories: 480,
    ecoPoints: 95,
    address: 'Центральный парк',
    lat: 51.1542,
    lng: 71.4228,
  },
];


export function QalaSportModule({
  onOpenOnMap,
  onLogWorkoutPlan,
}: {
  onOpenOnMap: (name: string, address: string, lat: number, lng: number) => void;
  onLogWorkoutPlan: (title: string) => Promise<void>;
}) {
  const [completedKm, setCompletedKm] = useState(6.4);
  const [workoutsCount, setWorkoutsCount] = useState(2);
  const [ecoPoints, setEcoPoints] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('qala_eco_points') || '120');
      return Number.isFinite(saved) ? saved : 120;
    } catch {
      return 120;
    }
  });

  const addEcoPoints = (pts: number) => {
    setEcoPoints((prev) => {
      const next = prev + pts;
      try {
        window.localStorage.setItem('qala_eco_points', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="space-y-5 mx-auto max-w-4xl">
      <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/10 pb-5 dark:border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                Qala Sport & Eco
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Беговые, веломаршруты Астаны и эко-баллы за активность
              </p>
            </div>
          </div>

          <div className="flex gap-5 text-right">
            <div>
              <div className="font-mono text-xl font-extrabold text-slate-900 tabular-nums dark:text-slate-100">
                {completedKm.toFixed(1)} км
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">за неделю</div>
            </div>
            <div>
              <div className="font-mono text-xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                {workoutsCount}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">тренировки</div>
            </div>
            <div>
              <div className="flex items-center justify-end gap-1 font-mono text-xl font-extrabold text-teal-600 tabular-nums dark:text-teal-300">
                <Leaf className="h-4 w-4" />
                {ecoPoints}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">эко-баллов</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {SPORT_ROUTES.map((route) => (
            <div
              key={route.id}
              className="liquid-glass-subtle flex flex-col justify-between rounded-2xl p-4 space-y-4"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  <span>{route.type}</span>
                  <span className="font-mono">+{route.ecoPoints} эко</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {route.name}
                </h3>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {route.address}
                </div>
                <div className="mt-3 flex items-center gap-3 font-mono text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                  <span className="flex items-center gap-1">
                    <Bike className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    {route.distanceKm} км
                  </span>
                  <span>{route.durationMin} мин</span>
                  <span>{route.calories} ккал</span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCompletedKm((k) => Number((k + route.distanceKm).toFixed(1)));
                    setWorkoutsCount((c) => c + 1);
                    addEcoPoints(route.ecoPoints);
                    onLogWorkoutPlan(
                      `Тренировка: ${route.name} (${route.distanceKm} км, +${route.ecoPoints} эко-баллов)`
                    );
                  }}
                  className="w-full rounded-xl bg-emerald-800 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                >
                  Отметить тренировку (+{route.ecoPoints} эко)
                </button>
                <button
                  type="button"
                  onClick={() => onOpenOnMap(route.name, route.address, route.lat, route.lng)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/80 py-2 text-xs font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-100"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Показать на карте
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AstanaEvents onLogWorkoutPlan={onLogWorkoutPlan} onOpenOnMap={onOpenOnMap} />
    </div>
  );
}

type LiveEvent = {
  id: number;
  title: string;
  kind: string;
  type: string;
  venue: string;
  date: string;
  priceFrom: number;
  age: number;
  poster: string;
  url: string;
  lat: number | null;
  lng: number | null;
};

const EVENT_KINDS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'concert', label: 'Концерты' },
  { id: 'theatre', label: 'Театр' },
  { id: 'sport', label: 'Спорт' },
  { id: 'kids', label: 'Детям' },
  { id: 'art', label: 'Выставки' },
  { id: 'standup', label: 'Стендап' },
  { id: 'fun', label: 'Развлечения' },
];

const WHEN_OPTIONS: Array<{ id: 'all' | 'today' | 'tomorrow' | 'weekend' | 'week'; label: string }> = [
  { id: 'all', label: 'Любая дата' },
  { id: 'today', label: 'Сегодня' },
  { id: 'tomorrow', label: 'Завтра' },
  { id: 'weekend', label: 'Выходные' },
  { id: 'week', label: '7 дней' },
];

/** Афиша сүзгісі: күн бойынша (жергілікті уақыт) */
function inWhen(iso: string, when: 'all' | 'today' | 'tomorrow' | 'weekend' | 'week') {
  if (when === 'all') return true;
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return false;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const dayIdx = Math.floor((d.getTime() - start.getTime()) / 86400000);
  if (when === 'today') return dayIdx === 0;
  if (when === 'tomorrow') return dayIdx === 1;
  if (when === 'week') return dayIdx >= 0 && dayIdx < 7;
  // жақын демалыс: сенбі мен жексенбі (бүгін жексенбі болса — бүгін)
  const wd = start.getDay();
  const toSat = wd === 0 ? -1 : 6 - wd;
  return dayIdx >= toSat && dayIdx <= toSat + 1 && d.getDay() % 6 === 0;
}

function fmtEventDate(iso: string) {
  if (!iso) return 'Дата уточняется';
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const ui = getUiLang();
  const hasTime = /T\d{2}:\d{2}/.test(iso) && !/T00:00(:00)?/.test(iso);
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  let day: string;
  if (ui === 'kk') {
    // Браузерлерде қазақ локалі әрдайым бола бермейді — өзіміз пішімдейміз
    const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
    const days = ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'];
    day = `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
  } else {
    day = d.toLocaleDateString(ui === 'en' ? 'en-GB' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
  }
  return hasTime ? `${day} · ${hhmm}` : day;
}

/** Астана афишасы: kino.kz ашық деректері (концерттер, театр, спорт, балалар, көрмелер) */
function AstanaEvents({
  onLogWorkoutPlan,
  onOpenOnMap,
}: {
  onLogWorkoutPlan: (title: string) => void;
  onOpenOnMap: (name: string, address: string, lat: number, lng: number) => void;
}) {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [info, setInfo] = useState<{ isLive: boolean; stale: boolean; error?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState('all');
  const [when, setWhen] = useState<'all' | 'today' | 'tomorrow' | 'weekend' | 'week'>('all');
  const [venue, setVenue] = useState('all');

  const load = async (refresh = false) => {
    setLoading(true);
    try {
      const r = await fetch(`/api/events/astana${refresh ? '?refresh=1' : ''}`);
      const d = (await r.json()) as { events?: LiveEvent[]; isLive: boolean; stale: boolean; error?: string };
      setEvents(d.events || []);
      setInfo({ isLive: d.isLive, stale: d.stale, error: d.error });
    } catch {
      setInfo({ isLive: false, stale: false, error: 'нет связи с сервером QALA' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const kinds = EVENT_KINDS.filter((k) => k.id === 'all' || events.some((e) => e.kind === k.id));
  const venues = Array.from(new Set(events.map((e) => e.venue).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ru'));
  const shown = events.filter((e) => (kind === 'all' || e.kind === kind) && (venue === 'all' || e.venue === venue) && inWhen(e.date, when));

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-sm">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">Афиша событий Астаны</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Концерты, театр, спорт и выставки · <span translate="no">kino.kz</span>
              {info?.isLive && !info.stale && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500 align-middle" />}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Обновить
        </button>
      </div>

      {kinds.length > 2 && (
        <div className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${kind === k.id ? 'bg-rose-600 text-white' : 'bg-white/70 text-slate-700 hover:bg-white dark:bg-white/10 dark:text-slate-200'}`}
            >
              {k.label}
              {k.id !== 'all' && <span className="ml-1 opacity-60">{events.filter((e) => e.kind === k.id).length}</span>}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {WHEN_OPTIONS.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => setWhen(w.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              when === w.id ? 'bg-[#2a1d10] text-[#fbf3e6] dark:bg-orange-500 dark:text-slate-950' : 'bg-white/70 text-slate-700 hover:bg-white dark:bg-white/10 dark:text-slate-200'
            }`}
          >
            {w.label}
          </button>
        ))}
        {venues.length > 1 && (
          <select
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            aria-label="Место проведения"
            className="ml-auto max-w-[220px] truncate rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-semibold text-slate-800 dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
          >
            <option value="all">Все места</option>
            {venues.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
      </div>

      {info?.stale && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
          kino.kz сейчас недоступен — показана последняя сохранённая афиша.
        </p>
      )}

      {loading && !events.length ? (
        <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">Загружаем афишу Астаны…</p>
      ) : !shown.length ? (
        <div className="rounded-2xl bg-white/60 p-5 text-center text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">
          {info && !info.isLive
            ? `Афиша не загрузилась${info.error ? ` (${info.error})` : ''}. Проверьте интернет и нажмите «Обновить».`
            : 'По этим фильтрам событий нет.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {shown.map((ev) => (
            <div key={ev.id} className="liquid-glass-subtle flex gap-3 rounded-2xl p-3">
              <div className="relative h-32 w-[88px] shrink-0 overflow-hidden rounded-xl bg-slate-900">
                {ev.poster ? (
                  <img src={ev.poster} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-rose-300">
                    <Ticket className="h-6 w-6" />
                  </div>
                )}
                {ev.age > 0 && (
                  <span className="absolute top-1 left-1 rounded-md bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{ev.age}+</span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold">
                    <span className="text-rose-600 dark:text-rose-400">{ev.type || EVENT_KINDS.find((k) => k.id === ev.kind)?.label}</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300" translate="no">{fmtEventDate(ev.date)}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 font-display text-sm font-extrabold leading-snug text-slate-900 dark:text-slate-100" translate="no">
                    {ev.title}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                    <span translate="no">{ev.venue}</span>
                    {ev.priceFrom > 0 && (
                      <>
                        {' · '}
                        <span className="font-mono font-bold">{`от ${ev.priceFrom.toLocaleString('ru-RU')} ₸`}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <a
                    href={ev.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 dark:bg-rose-600"
                  >
                    <ExternalLink className="h-3 w-3" /> Билеты
                  </a>
                  <button
                    type="button"
                    onClick={() => onLogWorkoutPlan(`Событие: ${ev.title} (${fmtEventDate(ev.date)})`)}
                    className="flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-100"
                  >
                    <CalendarPlus className="h-3 w-3" /> В планы
                  </button>
                  {ev.lat && ev.lng && (
                    <button
                      type="button"
                      onClick={() => onOpenOnMap(ev.title, ev.venue, ev.lat as number, ev.lng as number)}
                      className="flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-100"
                    >
                      <MapPin className="h-3 w-3" /> Карта
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
