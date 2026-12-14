/**
 * QALA Music — музыкальный раздел супер-приложения (развитие «Толқын»).
 *
 * Источники:
 *  • Яндекс Музыка через сервер QALA (/api/music/yandex/*): «Моя волна», «Мне нравится» (все треки,
 *    грузятся страницами), поиск, лайки. Токен хранится только на сервере.
 *  • Живое радио Казахстана (/api/radio/kz, radio-browser.info) через прокси QALA.
 */
import {
  ExternalLink,
  Heart,
  KeyRound,
  ListMusic,
  Loader2,
  LogOut,
  Music,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

// --------------------------------------------------------------------------- //
// Типы
// --------------------------------------------------------------------------- //
export interface YmTrack {
  id: string;
  albumId: string;
  title: string;
  artists: string;
  album: string;
  cover: string;
  durationMs: number;
  available: boolean;
  explicit: boolean;
}

interface Station {
  id: string;
  name: string;
  url: string;
  tags: string;
  codec?: string;
  bitrate?: number;
  favicon?: string;
}

type Item =
  | { key: string; kind: 'ym'; track: YmTrack }
  | { key: string; kind: 'radio'; station: Station };

type Tab = 'wave' | 'likes' | 'search' | 'radio';
type RepeatMode = 'off' | 'all' | 'one';
type QueueSource = 'wave' | 'likes' | 'search' | 'radio';

interface YmStatus {
  connected: boolean;
  login?: string;
  name?: string;
  plus?: boolean;
}

interface MediaState {
  id: string;
  title: string;
  subtitle: string;
  isPlaying: boolean;
}

/** Проверенные эфиры Казахстана — всегда первыми; ниже добавляется каталог radio-browser.info */
const PINNED_STATIONS: Station[] = [
  { id: 'qazaq-radiosy', name: 'Қазақ радиосы', tags: 'Ұлттық радио · ҚазТРК', url: 'https://radio-streams.kaztrk.kz/qazradio/qazradio/icecast.audio' },
  { id: 'shalqar', name: 'Шалқар', tags: 'Қазақ музыкасы және мәдениет · ҚазТРК', url: 'https://radio-streams.kaztrk.kz/shalqar/shalqar/icecast.audio' },
  { id: 'love-radio', name: 'Love Radio Казахстан', tags: 'Поп-хиты и танцевальная музыка', url: 'https://stream.gakku.tv:8443/love128.mp3' },
  { id: 'classic-kz', name: 'Радио Classic', tags: 'Классическая музыка · ҚазТРК', url: 'https://radio-streams.kaztrk.kz/classic/classic/icecast.audio' },
  { id: 'zhana-fm', name: 'Жаңа FM', tags: 'Хиты и русская музыка', url: 'https://live.zhanafm.kz:8443/zhanafm_onair' },
  { id: 'tengri-fm', name: 'Tengri FM', tags: 'Классика хитов', url: 'http://91.201.214.229:8000/tengrifm' },
  { id: 'aspan-fm', name: 'Aspan FM', tags: 'Қазақ эстрадасы', url: 'http://77.240.38.228:8000/aspanfm' },
  { id: 'avtoradio-kz', name: 'Авторадио Казахстан', tags: 'Поп, қазақ және русская музыка', url: 'http://178.88.167.62:8080/AVTORADIO_192' },
  { id: 'beu-fm', name: '((beu)) FM', tags: 'Заманауи қазақ поп-музыкасы', url: 'https://stream.beufm.kz/beufm' },
  { id: 'lux-fm', name: 'Lux FM', tags: 'Музыка и культура', url: 'https://service.luxfm.kz/bc/live' },
];

// --------------------------------------------------------------------------- //
// Утилиты
// --------------------------------------------------------------------------- //
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...(init.headers || {}) } : init?.headers,
  });
  const data = (await r.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (!r.ok) throw new Error(data.message || data.error || `Ошибка ${r.status}`);
  return data;
}

const post = <T,>(path: string, body: unknown = {}) => api<T>(path, { method: 'POST', body: JSON.stringify(body) });

function fmt(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const ymItem = (t: YmTrack): Item => ({ key: `ym-${t.id}`, kind: 'ym', track: t });
const radioItem = (s: Station): Item => ({ key: `radio-${s.id}`, kind: 'radio', station: s });

function itemSrc(it: Item): string {
  if (it.kind === 'ym') return `/api/music/yandex/stream/${encodeURIComponent(it.track.id)}`;
  const u = it.station.url;
  return u.startsWith('https://') ? u : `/api/radio/proxy?url=${encodeURIComponent(u)}`;
}

const itemTitle = (it: Item) => (it.kind === 'ym' ? it.track.title : it.station.name);
const itemSubtitle = (it: Item) => (it.kind === 'ym' ? it.track.artists : it.station.tags || 'Радио · LIVE');
const itemCover = (it: Item) => (it.kind === 'ym' ? it.track.cover : it.station.favicon || '');

function readNum(key: string, def: number): number {
  try {
    const v = Number(window.localStorage.getItem(key));
    return window.localStorage.getItem(key) !== null && Number.isFinite(v) ? v : def;
  } catch {
    return def;
  }
}

function save(key: string, v: string) {
  try {
    window.localStorage.setItem(key, v);
  } catch {
    // ignore
  }
}

// --------------------------------------------------------------------------- //
// Мелкие компоненты
// --------------------------------------------------------------------------- //
function Cover({ src, size = 'h-11 w-11', radio = false }: { src: string; size?: string; radio?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`${size} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white`}>
        {radio ? <Radio className="h-1/2 w-1/2" /> : <Music className="h-1/2 w-1/2" />}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`${size} shrink-0 rounded-xl object-cover`}
    />
  );
}

function Bars() {
  return (
    <span className="qm-bars flex h-3.5 items-end gap-[2px]" aria-hidden>
      <i className="w-[3px] rounded-sm bg-sky-500" />
      <i className="w-[3px] rounded-sm bg-sky-500" />
      <i className="w-[3px] rounded-sm bg-sky-500" />
    </span>
  );
}

function TrackRow({
  track,
  index,
  active,
  playing,
  liked,
  onPlay,
  onLike,
}: {
  track: YmTrack;
  index: number;
  active: boolean;
  playing: boolean;
  liked: boolean;
  onPlay: () => void;
  onLike: () => void;
}) {
  return (
    <div
      className={`group flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors ${
        active ? 'bg-sky-500/15 ring-1 ring-sky-500/40' : 'hover:bg-white/50 dark:hover:bg-white/5'
      } ${track.available ? '' : 'opacity-50'}`}
    >
      <button type="button" onClick={onPlay} disabled={!track.available} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="hidden w-7 shrink-0 text-center font-mono text-[11px] text-slate-500 tabular-nums sm:block dark:text-slate-400">
          {active && playing ? <Bars /> : index + 1}
        </span>
        <div className="relative">
          <Cover src={track.cover} />
          <span className="absolute inset-0 hidden items-center justify-center rounded-xl bg-black/40 text-white group-hover:flex">
            {active && playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </span>
        </div>
        <div className="min-w-0">
          <div className={`truncate text-sm font-semibold ${active ? 'text-sky-700 dark:text-sky-300' : 'text-slate-900 dark:text-slate-100'}`}>
            {track.title}
            {track.explicit && (
              <span className="ml-1.5 rounded bg-slate-500/20 px-1 text-[9px] font-bold text-slate-600 dark:text-slate-300">E</span>
            )}
          </div>
          <div className="truncate text-xs text-slate-600 dark:text-slate-400">
            {track.artists}
            {track.album ? ` · ${track.album}` : ''}
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={onLike}
        aria-label={liked ? 'Убрать из «Мне нравится»' : 'В «Мне нравится»'}
        className={`rounded-full p-2 transition-colors ${liked ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
      >
        <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
      </button>
      <span className="w-10 shrink-0 text-right font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
        {fmt(track.durationMs / 1000)}
      </span>
    </div>
  );
}

// --------------------------------------------------------------------------- //
// Подключение Яндекс Музыки
// --------------------------------------------------------------------------- //
function YandexConnect({ onConnected }: { onConnected: (s: YmStatus) => void }) {
  const [code, setCode] = useState<{ userCode: string; verificationUrl: string; interval: number } | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showToken, setShowToken] = useState(false);

  useEffect(() => {
    if (!code) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      try {
        const r = await post<{ state: string; message?: string } & YmStatus>('/api/music/yandex/device/poll');
        if (stop) return;
        if (r.state === 'ok') {
          setCode(null);
          onConnected(r);
          return;
        }
        if (r.state === 'expired') {
          setCode(null);
          setErr('Код истёк — получите новый');
          return;
        }
        if (r.state === 'denied') {
          setCode(null);
          setErr(r.message || 'Вход отклонён');
          return;
        }
      } catch (e) {
        setErr((e as Error).message);
      }
      timer = window.setTimeout(tick, Math.max(3, code.interval) * 1000);
    };
    let timer = window.setTimeout(tick, Math.max(3, code.interval) * 1000);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [code, onConnected]);

  const startDevice = async () => {
    setBusy(true);
    setErr('');
    try {
      setCode(await post('/api/music/yandex/device/start'));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendToken = async () => {
    setBusy(true);
    setErr('');
    try {
      onConnected(await post<YmStatus>('/api/music/yandex/token', { token }));
      setToken('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="liquid-glass-subtle space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFCC00] text-slate-900">
          <Music className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">Подключите Яндекс Музыку</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            «Моя волна», все ваши треки из «Мне нравится», поиск и лайки — прямо в QALA. Токен хранится только на сервере QALA.
          </p>
        </div>
      </div>

      {code ? (
        <div className="space-y-3 rounded-2xl bg-white/70 p-4 text-center dark:bg-slate-900/60">
          <div className="text-xs text-slate-600 dark:text-slate-400">Откройте страницу и введите код:</div>
          <a
            href={code.verificationUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 underline dark:text-sky-300"
          >
            {code.verificationUrl.replace(/^https?:\/\//, '')}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <div className="select-all font-mono text-3xl font-extrabold tracking-[0.3em] text-slate-900 dark:text-white">{code.userCode}</div>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Жду подтверждения в Яндексе…
          </div>
          <button type="button" onClick={() => setCode(null)} className="text-xs text-slate-500 underline">
            Отмена
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startDevice}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Войти по коду
          </button>
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            className="rounded-xl bg-white/70 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-100"
          >
            У меня есть токен
          </button>
        </div>
      )}

      {showToken && !code && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (token.trim()) void sendToken();
          }}
        >
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="y0_…"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-white/80 px-3 py-2 font-mono text-xs dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100"
          />
          <button type="submit" disabled={busy || !token.trim()} className="rounded-xl bg-sky-600 px-4 text-xs font-bold text-white disabled:opacity-50">
            Подключить
          </button>
        </form>
      )}

      {err && <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">{err}</div>}
    </div>
  );
}

// --------------------------------------------------------------------------- //
// Главный модуль
// --------------------------------------------------------------------------- //
export function QalaMusicModule({
  onMediaChange,
  externalCommand,
}: {
  onMediaChange?: (state: MediaState | null) => void;
  externalCommand?: { target: 'radio'; action: 'toggle' | 'stop'; seq: number } | null;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [tab, setTab] = useState<Tab>('wave');

  // Яндекс
  const [ym, setYm] = useState<YmStatus | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [likes, setLikes] = useState<YmTrack[]>([]);
  const [likesTotal, setLikesTotal] = useState(0);
  const [likesLoading, setLikesLoading] = useState(false);
  const [likesFilter, setLikesFilter] = useState('');
  const [wave, setWave] = useState<YmTrack[]>([]);
  const [waveLoading, setWaveLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<YmTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  // Радио
  const [stations, setStations] = useState<Station[]>(PINNED_STATIONS);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [radioLoaded, setRadioLoaded] = useState(false);

  // Плеер
  const [queue, setQueue] = useState<Item[]>([]);
  const [queueSource, setQueueSource] = useState<QueueSource>('wave');
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => readNum('qala_music_volume', 0.8));
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(() => readNum('qala_music_shuffle', 0) === 1);
  const [repeat, setRepeat] = useState<RepeatMode>(() => (['off', 'all', 'one'] as const)[readNum('qala_music_repeat', 0)] || 'off');
  const historyRef = useRef<number[]>([]);
  const current = index >= 0 ? queue[index] : undefined;
  const loadingMoreWave = useRef(false);

  // ---------------- Яндекс: статус и загрузка ----------------
  // Без Яндекса сразу показываем радио; с Яндексом — «Мою волну» (если пользователь сам не переключил вкладку)
  const tabTouched = useRef(false);
  useEffect(() => {
    api<YmStatus>('/api/music/yandex/status')
      .then((s) => {
        setYm(s);
        if (!s.connected && !tabTouched.current) setTab('radio');
      })
      .catch(() => {
        setYm({ connected: false });
        if (!tabTouched.current) setTab('radio');
      });
  }, []);

  const loadWave = useCallback(async (after = '') => {
    setWaveLoading(true);
    try {
      const r = await api<{ tracks: YmTrack[] }>(`/api/music/yandex/wave${after ? `?after=${encodeURIComponent(after)}` : ''}`);
      setWave((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return after ? [...prev, ...r.tracks.filter((t) => !seen.has(t.id))] : r.tracks;
      });
      return r.tracks;
    } catch (e) {
      setError((e as Error).message);
      return [];
    } finally {
      setWaveLoading(false);
    }
  }, []);

  // Все «Мне нравится»: первая страница сразу, остальные — фоном, пока не загрузятся все (800+)
  const loadLikes = useCallback(async (refresh = false) => {
    setLikesLoading(true);
    setError('');
    try {
      const first = await api<{ total: number; tracks: YmTrack[]; likedIds: string[] | null }>(
        `/api/music/yandex/likes?offset=0&limit=200${refresh ? '&refresh=1' : ''}`
      );
      setLikes(first.tracks);
      setLikesTotal(first.total);
      if (first.likedIds) setLikedIds(new Set(first.likedIds));
      let loaded = first.tracks.length;
      let acc = first.tracks;
      while (loaded < first.total) {
        const page = await api<{ tracks: YmTrack[] }>(`/api/music/yandex/likes?offset=${loaded}&limit=200`);
        if (!page.tracks.length) break;
        acc = [...acc, ...page.tracks];
        loaded += page.tracks.length;
        setLikes(acc);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLikesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ym?.connected) return;
    void loadWave();
    void loadLikes();
  }, [ym?.connected, loadWave, loadLikes]);

  useEffect(() => {
    if (tab !== 'radio' || radioLoaded) return;
    setRadioLoaded(true);
    setCatalogLoading(true);
    api<{ stations?: Station[]; data?: Station[] }>('/api/radio/kz')
      .then((r) => {
        const pinnedUrls = new Set(PINNED_STATIONS.map((s) => s.url));
        const list = (r.stations || r.data || []).filter((s) => s.url && !pinnedUrls.has(s.url));
        setStations([...PINNED_STATIONS, ...list]);
      })
      .catch(() => undefined)
      .finally(() => setCatalogLoading(false));
  }, [tab, radioLoaded]);

  const doSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError('');
    try {
      setResults((await api<{ tracks: YmTrack[] }>(`/api/music/yandex/search?q=${encodeURIComponent(query.trim())}`)).tracks);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const toggleLike = async (t: YmTrack) => {
    const liked = !likedIds.has(t.id);
    setLikedIds((prev) => {
      const n = new Set(prev);
      if (liked) n.add(t.id);
      else n.delete(t.id);
      return n;
    });
    try {
      await post('/api/music/yandex/like', { id: t.id, liked });
      setLikes((prev) => (liked ? [t, ...prev.filter((x) => x.id !== t.id)] : prev.filter((x) => x.id !== t.id)));
      setLikesTotal((n) => n + (liked ? 1 : -1));
    } catch (e) {
      setError((e as Error).message);
      setLikedIds((prev) => {
        const n = new Set(prev);
        if (liked) n.delete(t.id);
        else n.add(t.id);
        return n;
      });
    }
  };

  const disconnect = async () => {
    audioRef.current?.pause();
    await post('/api/music/yandex/disconnect').catch(() => undefined);
    setYm({ connected: false });
    setLikes([]);
    setWave([]);
    setResults([]);
    setLikedIds(new Set());
    if (current?.kind === 'ym') {
      setQueue([]);
      setIndex(-1);
    }
  };

  // ---------------- Плеер ----------------
  const playAt = useCallback((items: Item[], i: number, source: QueueSource) => {
    setQueue(items);
    setQueueSource(source);
    setIndex(i);
    historyRef.current = [];
    setIsPlaying(true);
  }, []);

  // Смена трека → загрузить источник и играть
  const currentKey = current?.key;
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !current) return;
    el.src = itemSrc(current);
    setTime(0);
    setDuration(current.kind === 'ym' ? current.track.durationMs / 1000 : 0);
    if (isPlaying) {
      setBuffering(true);
      el.play().catch(() => setIsPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.volume = muted ? 0 : volume;
    save('qala_music_volume', String(volume));
  }, [volume, muted]);

  useEffect(() => save('qala_music_shuffle', shuffle ? '1' : '0'), [shuffle]);
  useEffect(() => save('qala_music_repeat', String(['off', 'all', 'one'].indexOf(repeat))), [repeat]);

  const play = useCallback(() => {
    const el = audioRef.current;
    if (!el || !current) return;
    if (current.kind === 'radio') el.src = itemSrc(current); // живой эфир — всегда с текущего момента
    setIsPlaying(true);
    setBuffering(true);
    el.play().catch(() => setIsPlaying(false));
  }, [current]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setBuffering(false);
  }, []);

  const toggle = useCallback(() => (isPlaying ? pause() : play()), [isPlaying, pause, play]);

  const next = useCallback(
    (auto = false) => {
      if (!queue.length || index < 0) return;
      if (current?.kind === 'radio') return;
      if (auto && repeat === 'one') {
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          void el.play();
        }
        return;
      }
      let ni: number;
      if (shuffle && queue.length > 1) {
        do ni = Math.floor(Math.random() * queue.length);
        while (ni === index);
      } else {
        ni = index + 1;
      }
      if (ni >= queue.length) {
        if (queueSource === 'wave') {
          // «Моя волна» бесконечна — догружаем
          const lastId = current?.kind === 'ym' ? current.track.id : '';
          void loadWave(lastId).then((more) => {
            if (!more.length) return;
            setQueue((q) => {
              const seen = new Set(q.map((x) => x.key));
              const add = more.map(ymItem).filter((x) => !seen.has(x.key));
              return [...q, ...add];
            });
            setIndex((i) => i + 1);
          });
          return;
        }
        if (repeat === 'all') ni = 0;
        else {
          pause();
          return;
        }
      }
      historyRef.current.push(index);
      setIsPlaying(true);
      setIndex(ni);
    },
    [queue, index, current, repeat, shuffle, queueSource, loadWave, pause]
  );

  const prev = useCallback(() => {
    const el = audioRef.current;
    if (el && el.currentTime > 4) {
      el.currentTime = 0;
      return;
    }
    const back = historyRef.current.pop();
    if (back !== undefined) setIndex(back);
    else if (index > 0) setIndex(index - 1);
    setIsPlaying(true);
  }, [index]);

  // «Моя волна»: заранее догружаем, когда до конца очереди осталось 2 трека
  useEffect(() => {
    if (queueSource !== 'wave' || index < 0 || index < queue.length - 2 || loadingMoreWave.current) return;
    const last = queue[queue.length - 1];
    if (!last || last.kind !== 'ym') return;
    loadingMoreWave.current = true;
    void loadWave(last.track.id)
      .then((more) =>
        setQueue((q) => {
          const seen = new Set(q.map((x) => x.key));
          return [...q, ...more.map(ymItem).filter((x) => !seen.has(x.key))];
        })
      )
      .finally(() => {
        loadingMoreWave.current = false;
      });
  }, [queueSource, index, queue, loadWave]);

  // Команды мини-плеера QALA
  useEffect(() => {
    if (!externalCommand || externalCommand.target !== 'radio') return;
    if (externalCommand.action === 'stop') pause();
    else toggle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCommand?.seq]);

  // Сообщаем QALA (мини-плеер) о состоянии
  useEffect(() => {
    if (!current) return;
    onMediaChange?.({ id: current.key, title: itemTitle(current), subtitle: itemSubtitle(current), isPlaying });
  }, [current, isPlaying, onMediaChange]);

  // Экран блокировки / наушники (Media Session API)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    const cover = itemCover(current);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: itemTitle(current),
      artist: itemSubtitle(current),
      album: current.kind === 'ym' ? current.track.album : 'QALA Radio',
      artwork: cover ? [{ src: cover.replace('300x300', '600x600'), sizes: '600x600' }] : [],
    });
    const ms = navigator.mediaSession;
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(a, h);
      } catch {
        // не поддерживается
      }
    };
    set('play', play);
    set('pause', pause);
    set('nexttrack', current.kind === 'ym' ? () => next() : null);
    set('previoustrack', current.kind === 'ym' ? prev : null);
    set('seekto', (d) => {
      if (audioRef.current && d.seekTime !== undefined) audioRef.current.currentTime = d.seekTime;
    });
  }, [current, play, pause, next, prev]);

  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // ---------------- Списки ----------------
  const filteredLikes = useMemo(() => {
    const f = likesFilter.trim().toLowerCase();
    if (!f) return likes;
    return likes.filter((t) => `${t.title} ${t.artists} ${t.album}`.toLowerCase().includes(f));
  }, [likes, likesFilter]);

  const playList = (list: YmTrack[], i: number, source: QueueSource) => {
    const t = list[i];
    if (current?.kind === 'ym' && current.track.id === t.id) {
      toggle();
      return;
    }
    const playable = list.filter((x) => x.available);
    playAt(playable.map(ymItem), Math.max(0, playable.findIndex((x) => x.id === t.id)), source);
  };

  const renderTracks = (list: YmTrack[], source: QueueSource) => (
    <div className="space-y-0.5">
      {list.map((t, i) => (
        <TrackRow
          key={`${source}-${t.id}`}
          track={t}
          index={i}
          active={current?.kind === 'ym' && current.track.id === t.id}
          playing={isPlaying}
          liked={likedIds.has(t.id)}
          onPlay={() => playList(list, i, source)}
          onLike={() => void toggleLike(t)}
        />
      ))}
    </div>
  );

  const tabs: Array<{ id: Tab; label: string; icon: typeof Music }> = [
    { id: 'wave', label: 'Моя волна', icon: Sparkles },
    { id: 'likes', label: 'Мне нравится', icon: Heart },
    { id: 'search', label: 'Поиск', icon: Search },
    { id: 'radio', label: 'Радио KZ', icon: Radio },
  ];

  const needsYandex = tab !== 'radio' && ym && !ym.connected;
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const isRadio = current?.kind === 'radio';

  return (
    <div className="liquid-glass mx-auto max-w-4xl space-y-5 rounded-3xl p-4 sm:p-7">
      <audio
        ref={audioRef}
        preload="none"
        className="hidden"
        onPlaying={() => {
          setBuffering(false);
          setIsPlaying(true);
        }}
        onWaiting={() => setBuffering(true)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => next(true)}
        onError={() => {
          if (!current) return;
          setBuffering(false);
          if (current.kind === 'ym' && queue.length > 1) {
            setError(`Не удалось воспроизвести «${current.track.title}» — переключаю дальше`);
            window.setTimeout(() => next(), 800);
          } else {
            setIsPlaying(false);
            setError(current.kind === 'radio' ? 'Эфир станции сейчас недоступен' : 'Трек недоступен');
          }
        }}
      />

      {/* Шапка */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 pb-4 dark:border-white/10">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
            <Music className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">QALA Music</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {ym?.connected
                ? `Яндекс Музыка · ${ym.name || ym.login}${ym.plus ? ' · Плюс' : ''}`
                : 'Яндекс Музыка и живое радио Казахстана'}
            </p>
          </div>
        </div>
        {ym?.connected && (
          <button
            type="button"
            onClick={() => void disconnect()}
            className="flex items-center gap-1.5 rounded-xl bg-white/60 px-3 py-2 text-[11px] font-semibold text-slate-700 hover:bg-white dark:bg-slate-800/70 dark:text-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" /> Отключить Яндекс
          </button>
        )}
      </div>

      {/* Вкладки */}
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              tabTouched.current = true;
              setTab(id);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              tab === id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white/50 text-slate-700 hover:bg-white/80 dark:bg-slate-800/60 dark:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {id === 'likes' && likesTotal > 0 && <span className="opacity-60">{likesTotal}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Содержимое */}
      <div className="min-h-[240px]">
        {ym === null && tab !== 'radio' && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        )}

        {needsYandex && <YandexConnect onConnected={setYm} />}

        {ym?.connected && tab === 'wave' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                if (queueSource === 'wave' && current?.kind === 'ym') toggle();
                else if (wave.length) playList(wave, 0, 'wave');
              }}
              disabled={!wave.length}
              className="relative flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-sky-500 to-emerald-400 p-5 text-left text-white shadow-lg disabled:opacity-70"
            >
              <span className="qm-wave-orb absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" aria-hidden />
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-indigo-600 shadow">
                {queueSource === 'wave' && isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
              </span>
              <span>
                <span className="block font-display text-2xl font-extrabold">Моя волна</span>
                <span className="block text-xs text-white/85">Бесконечный поток под ваш вкус — от Яндекс Музыки</span>
              </span>
            </button>
            {waveLoading && !wave.length ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : (
              renderTracks(wave, 'wave')
            )}
          </div>
        )}

        {ym?.connected && tab === 'likes' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={likesFilter}
                  onChange={(e) => setLikesFilter(e.target.value)}
                  placeholder="Найти в «Мне нравится»"
                  className="w-full rounded-xl border border-slate-900/10 bg-white/70 py-2 pl-9 pr-3 text-sm dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                disabled={!filteredLikes.length}
                onClick={() => {
                  setShuffle(true);
                  const list = filteredLikes.filter((t) => t.available);
                  playAt(list.map(ymItem), Math.floor(Math.random() * list.length), 'likes');
                }}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                <Shuffle className="h-3.5 w-3.5" /> Перемешать
              </button>
              <button
                type="button"
                onClick={() => void loadLikes(true)}
                disabled={likesLoading}
                aria-label="Обновить"
                className="rounded-xl bg-white/60 p-2 text-slate-700 hover:bg-white dark:bg-slate-800/70 dark:text-slate-200"
              >
                <RefreshCw className={`h-4 w-4 ${likesLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            <div className="flex items-center gap-2 px-1 text-[11px] text-slate-600 dark:text-slate-400">
              <ListMusic className="h-3.5 w-3.5" />
              {likesLoading && likes.length < likesTotal
                ? `Загружено ${likes.length} из ${likesTotal}…`
                : `${likesTotal} треков${likesFilter ? ` · найдено ${filteredLikes.length}` : ''}`}
            </div>
            {likesLoading && !likes.length ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : (
              renderTracks(filteredLikes, 'likes')
            )}
          </div>
        )}

        {ym?.connected && tab === 'search' && (
          <div className="space-y-3">
            <form onSubmit={doSearch} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Трек или исполнитель"
                className="w-full rounded-xl border border-slate-900/10 bg-white/70 py-2.5 pl-9 pr-24 text-sm dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Найти'}
              </button>
            </form>
            {results.length ? (
              renderTracks(results, 'search')
            ) : (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Ищите по всему каталогу Яндекс Музыки</p>
            )}
          </div>
        )}

        {tab === 'radio' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {stations.map((s, i) => {
              const active = current?.kind === 'radio' && current.station.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => (active ? toggle() : playAt(stations.map(radioItem), i, 'radio'))}
                  className={`flex items-center gap-3 rounded-2xl p-3 text-left transition-all ${
                    active ? 'bg-white/90 shadow-sm ring-2 ring-rose-500 dark:bg-slate-800/95' : 'liquid-glass-subtle'
                  }`}
                >
                  <Cover src={s.favicon || ''} radio />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      <span className="truncate">{s.name}</span>
                      {active && isPlaying && <Bars />}
                    </div>
                    <div className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                      {s.tags || 'Радио'}
                      {s.bitrate ? ` · ${s.bitrate} kbps` : ''}
                    </div>
                  </div>
                  <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">LIVE</span>
                </button>
              );
            })}
            {catalogLoading ? (
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500 sm:col-span-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Загружаю станции Казахстана…
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Плеер */}
      {current && (
        <div className="sticky bottom-2 z-10 rounded-3xl bg-slate-900/95 p-3.5 text-white shadow-2xl backdrop-blur sm:p-4 dark:bg-slate-950/95">
          <div className="flex items-center gap-3">
            <Cover src={itemCover(current)} size="h-12 w-12" radio={isRadio} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{itemTitle(current)}</div>
              <div className="truncate text-xs text-slate-300">
                {isRadio && <span className="mr-1.5 rounded bg-rose-500/30 px-1 text-[9px] font-bold text-rose-200">LIVE</span>}
                {itemSubtitle(current)}
              </div>
            </div>
            {current.kind === 'ym' && (
              <button
                type="button"
                onClick={() => void toggleLike(current.track)}
                aria-label="Мне нравится"
                className={`hidden p-2 sm:block ${likedIds.has(current.track.id) ? 'text-rose-400' : 'text-slate-400 hover:text-rose-300'}`}
              >
                <Heart className={`h-5 w-5 ${likedIds.has(current.track.id) ? 'fill-current' : ''}`} />
              </button>
            )}
            <div className="flex items-center gap-1">
              {!isRadio && (
                <button type="button" onClick={prev} aria-label="Предыдущий" className="p-2 text-slate-200 hover:text-white">
                  <SkipBack className="h-5 w-5 fill-current" />
                </button>
              )}
              <button
                type="button"
                onClick={toggle}
                aria-label={isPlaying ? 'Пауза' : 'Играть'}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900 hover:scale-105"
              >
                {buffering && isPlaying ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                )}
              </button>
              {!isRadio && (
                <button type="button" onClick={() => next()} aria-label="Следующий" className="p-2 text-slate-200 hover:text-white">
                  <SkipForward className="h-5 w-5 fill-current" />
                </button>
              )}
            </div>
          </div>

          {!isRadio && (
            <div className="mt-2.5 flex items-center gap-2.5 text-[10px] font-mono text-slate-400 tabular-nums">
              <span className="w-9 text-right">{fmt(time)}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={0.1}
                value={progress}
                aria-label="Перемотка"
                onChange={(e) => {
                  const el = audioRef.current;
                  if (el && duration) el.currentTime = (Number(e.target.value) / 100) * duration;
                }}
                className="qm-range h-1 flex-1 accent-sky-400"
              />
              <span className="w-9">{fmt(duration)}</span>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {!isRadio && (
                <>
                  <button
                    type="button"
                    onClick={() => setShuffle((v) => !v)}
                    aria-pressed={shuffle}
                    aria-label="Перемешивание"
                    className={`rounded-lg p-1.5 ${shuffle ? 'text-sky-400' : 'text-slate-500 hover:text-slate-200'}`}
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
                    aria-label={`Повтор: ${repeat === 'off' ? 'выкл' : repeat === 'all' ? 'все' : 'один'}`}
                    className={`rounded-lg p-1.5 ${repeat !== 'off' ? 'text-sky-400' : 'text-slate-500 hover:text-slate-200'}`}
                  >
                    {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
                  </button>
                </>
              )}
              <span className="ml-1 text-[10px] text-slate-500">
                {isRadio ? 'Радио Казахстана' : `${index + 1} / ${queue.length} · ${tabs.find((t) => t.id === queueSource)?.label}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setMuted((m) => !m)} aria-label="Звук" className="p-1 text-slate-400 hover:text-white">
                {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                aria-label="Громкость"
                className="w-20 accent-sky-400 sm:w-24"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
