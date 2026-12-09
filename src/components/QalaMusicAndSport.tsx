import {
  Activity,
  Bike,
  CalendarPlus,
  ExternalLink,
  RefreshCw,
  Leaf,
  MapPin,
  Music,
  Pause,
  Play,
  Radio,
  Ticket,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getUiLang } from '../i18n';

interface RadioStation {
  id: string;
  name: string;
  genre: string;
  freq: string;
  streamUrl: string;
  isLiveStream?: boolean;
}

const viaProxy = (url: string) => (url.startsWith('http://') ? `/api/radio/proxy?url=${encodeURIComponent(url)}` : url);

/** Нағыз эфир: ағындар radio-browser.info ашық каталогынан (Қазақстан станциялары, тексерілген) */
const RADIO_STATIONS: RadioStation[] = [
  { id: 'qazaq-radiosy', name: 'Қазақ радиосы', genre: 'Ұлттық радио · ҚазТРК', freq: 'ҚазТРК', streamUrl: 'https://radio-streams.kaztrk.kz/qazradio/qazradio/icecast.audio', isLiveStream: true },
  { id: 'shalqar', name: 'Шалқар', genre: 'Қазақ музыкасы және мәдениет · ҚазТРК', freq: 'ҚазТРК', streamUrl: 'https://radio-streams.kaztrk.kz/shalqar/shalqar/icecast.audio', isLiveStream: true },
  { id: 'love-radio', name: 'Love Radio Казахстан', genre: 'Поп-хиты и танцевальная музыка', freq: 'Love Radio', streamUrl: 'https://stream.gakku.tv:8443/love128.mp3', isLiveStream: true },
  { id: 'classic-kz', name: 'Радио Classic', genre: 'Классическая музыка · ҚазТРК', freq: 'ҚазТРК', streamUrl: 'https://radio-streams.kaztrk.kz/classic/classic/icecast.audio', isLiveStream: true },
  { id: 'zhana-fm', name: 'Жаңа FM', genre: 'Хиты и русская музыка', freq: 'Жаңа FM', streamUrl: 'https://live.zhanafm.kz:8443/zhanafm_onair', isLiveStream: true },
  { id: 'tengri-fm', name: 'Tengri FM', genre: 'Классика хитов', freq: 'Tengri FM', streamUrl: viaProxy('http://91.201.214.229:8000/tengrifm'), isLiveStream: true },
  { id: 'aspan-fm', name: 'Aspan FM', genre: 'Қазақ эстрадасы', freq: 'Aspan FM', streamUrl: viaProxy('http://77.240.38.228:8000/aspanfm'), isLiveStream: true },
  { id: 'avtoradio-kz', name: 'Авторадио Казахстан', genre: 'Поп, қазақ және русская музыка', freq: 'Авторадио', streamUrl: viaProxy('http://178.88.167.62:8080/AVTORADIO_192'), isLiveStream: true },
  { id: 'beu-fm', name: '((beu)) FM', genre: 'Заманауи қазақ поп-музыкасы', freq: 'beu', streamUrl: 'https://stream.beufm.kz/beufm', isLiveStream: true },
  { id: 'lux-fm', name: 'Lux FM', genre: 'Музыка и культура', freq: 'Lux FM', streamUrl: 'https://service.luxfm.kz/bc/live', isLiveStream: true },
];

type CatalogStation = { id: string; name: string; url: string; tags: string; codec: string; bitrate: number };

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

export function QalaMusicModule({
  onMediaChange,
  externalCommand,
}: {
  onMediaChange?: (state: {
    id: string;
    title: string;
    subtitle: string;
    isPlaying: boolean;
  } | null) => void;
  externalCommand?: { target: 'radio'; action: 'toggle' | 'stop'; seq: number } | null;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [activeStation, setActiveStation] = useState<RadioStation>(RADIO_STATIONS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [streamStatus, setStreamStatus] = useState<'idle' | 'loading' | 'live' | 'error'>('idle');
  const [catalog, setCatalog] = useState<RadioStation[]>([]);
  const [showCatalog, setShowCatalog] = useState(false);

  useEffect(() => {
    fetch('/api/radio/kz')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { stations?: CatalogStation[] } | null) => {
        const known = new Set(RADIO_STATIONS.map((x) => x.streamUrl.replace(/^\/api\/radio\/proxy\?url=/, '')).map((u) => decodeURIComponent(u)));
        setCatalog(
          (d?.stations || [])
            .filter((st) => !known.has(st.url))
            .map((st) => ({
              id: st.id,
              name: st.name,
              genre: [st.tags, st.bitrate ? `${st.bitrate} kbps` : ''].filter(Boolean).join(' · ') || 'Қазақстан',
              freq: 'Online',
              streamUrl: viaProxy(st.url),
              isLiveStream: true,
            })),
        );
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (!externalCommand || externalCommand.target !== 'radio') return;
    const v = audioRef.current;
    if (!v) return;
    if (externalCommand.action === 'stop') {
      v.pause();
      if (!activeStation.isLiveStream) {
        try {
          v.currentTime = 0;
        } catch {
          // ignore
        }
      }
      setIsPlaying(false);
      setStreamStatus('idle');
    } else if (externalCommand.action === 'toggle') {
      if (v.paused) {
        setStreamStatus('loading');
        if (activeStation.isLiveStream) {
          v.load();
        }
        v.play().catch(() => {
          setStreamStatus('error');
          setIsPlaying(false);
        });
        setIsPlaying(true);
      } else {
        v.pause();
        setIsPlaying(false);
        setStreamStatus('idle');
      }
    }
  }, [activeStation.isLiveStream, externalCommand]);

  useEffect(() => {
    if (isPlaying) {
      onMediaChange?.({
        id: activeStation.id,
        title: activeStation.name,
        subtitle: activeStation.freq,
        isPlaying: true,
      });
    }
  }, [activeStation, isPlaying, onMediaChange]);

  const toggleStation = (station: RadioStation) => {
    if (activeStation.id === station.id && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      setStreamStatus('idle');
      onMediaChange?.({
        id: station.id,
        title: station.name,
        subtitle: station.freq,
        isPlaying: false,
      });
    } else {
      const switching = activeStation.id !== station.id;
      setActiveStation(station);
      setIsPlaying(true);
      setStreamStatus('loading');
      onMediaChange?.({
        id: station.id,
        title: station.name,
        subtitle: station.freq,
        isPlaying: true,
      });
      window.setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        if (switching || station.isLiveStream) {
          el.load();
        }
        el.play().catch(() => {
          setStreamStatus('error');
          setIsPlaying(false);
        });
      }, 60);
    }
  };

  return (
    <div className="liquid-glass mx-auto max-w-4xl rounded-3xl p-5 sm:p-7 space-y-6">
      <audio
        ref={audioRef}
        src={activeStation.streamUrl}
        preload="none"
        className="hidden"
        onPlaying={() => setStreamStatus('live')}
        onWaiting={() => setStreamStatus('loading')}
        onError={() => {
          if (isPlaying) {
            setStreamStatus('error');
            setIsPlaying(false);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          setStreamStatus('idle');
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/10 pb-5 dark:border-white/10">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Music className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              Qala Music & Radio
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Прямой эфир радиостанций Казахстана: ҚазТРК, Love Radio, Жаңа FM и другие
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white/70 px-4 py-2 dark:bg-slate-800/80">
          <Volume2 className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Громкость радио"
            className="w-24 accent-indigo-600"
          />
        </div>
      </div>

      {/* Active Player Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 p-5 text-white shadow-md dark:bg-slate-950/90">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl ${
              activeStation.id === 'love-radio' ? 'bg-rose-500/20' : 'bg-white/10'
            }`}
          >
            <Radio
              className={`h-6 w-6 ${
                activeStation.id === 'love-radio' ? 'text-rose-400' : 'text-sky-400'
              }`}
            />
          </div>
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-sky-300">
              <span>{activeStation.freq}</span>
              {activeStation.isLiveStream && (
                <span className="rounded-md bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                  LIVE FM
                </span>
              )}
              {isPlaying && streamStatus === 'loading' && (
                <span className="text-[10px] text-amber-300">Подключение…</span>
              )}
              {isPlaying && streamStatus === 'live' && (
                <span className="text-[10px] text-emerald-300">В эфире</span>
              )}
              {streamStatus === 'error' && (
                <span className="text-[10px] text-rose-300">Поток недоступен</span>
              )}
            </div>
            <div className="font-display text-lg font-bold">{activeStation.name}</div>
            <div className="text-xs text-slate-300">{activeStation.genre}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggleStation(activeStation)}
          className="flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-slate-100"
        >
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4 fill-current" />
              Пауза
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              Слушать эфир
            </>
          )}
        </button>
      </div>

      {/* Stations List */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[...RADIO_STATIONS, ...(showCatalog ? catalog : [])].map((station) => {
          const active = activeStation.id === station.id && isPlaying;
          const isLove = station.id === 'love-radio';
          return (
            <button
              key={station.id}
              type="button"
              onClick={() => toggleStation(station)}
              className={`flex items-center justify-between gap-3 rounded-2xl p-4 text-left transition-all ${
                active
                  ? isLove
                    ? 'bg-white/95 ring-2 ring-rose-500 shadow-sm dark:bg-slate-800/95'
                    : 'bg-white/90 ring-2 ring-indigo-600 shadow-sm dark:bg-slate-800/95'
                  : 'liquid-glass-subtle'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  <span>{station.name}</span>
                  {station.isLiveStream && (
                    <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                      LIVE
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                  {station.genre}
                </div>
              </div>
              <span
                className={`font-mono text-xs font-semibold shrink-0 ${
                  isLove
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-indigo-700 dark:text-indigo-400'
                }`}
              >
                {station.freq}
              </span>
            </button>
          );
        })}
      </div>

      {catalog.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Ещё {catalog.length} станций Казахстана · каталог <span translate="no">radio-browser.info</span>
          </span>
          <button
            type="button"
            onClick={() => setShowCatalog((v) => !v)}
            className="rounded-xl bg-white/75 px-3 py-1.5 font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-200"
          >
            {showCatalog ? 'Скрыть' : 'Показать все станции'}
          </button>
        </div>
      )}
    </div>
  );
}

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
  const shown = kind === 'all' ? events : events.filter((e) => e.kind === kind);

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
            : 'В этой категории пока нет событий.'}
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
