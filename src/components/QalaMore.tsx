/**
 * «Тағы» — барлық QALA сервистері.
 *  - MoreSheet: телефон (A нұсқасы) — ортадағы Q батырмасынан шығатын белгішелер торы.
 *  - MoreSidebar: компьютер (D нұсқасы) — сол жақтағы жиналатын шыны панель.
 *  - MorePanel: компьютер — доктағы «Тағы» батырмасынан төменнен шығатын панель, бет ауыспайды.
 * Түстер ұстамды, liquid glass стилі.
 */
import {
  Activity,
  Building2,
  Bus,
  ExternalLink,
  CloudSun,
  Coins,
  Compass,
  Film,
  HardDrive,
  Landmark,
  LayoutGrid,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket,
  Tv,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TouchEvent as RTouchEvent } from 'react';
import type { QalaSection } from '../types/qala';
import { QINO_URL, SPORT_URL } from '../data/externalApps';

export type MoreLang = 'kk' | 'ru' | 'en';
type Tr = Record<MoreLang, string>;
type GroupId = 'city' | 'money' | 'leisure' | 'helper' | 'settings';
type StatKey = 'appeals' | 'weather' | 'pay' | 'movies' | 'events' | 'radio' | 'news';

export interface MoreTarget {
  section: QalaSection;
  sysTab?: 'appeals_map';
  /** бөлек сайт — жаңа қойындыда ашылады */
  href?: string;
}

interface ServiceDef {
  key: string;
  target: MoreTarget;
  group: GroupId;
  icon: typeof LayoutGrid;
  title: Tr;
  desc: Tr;
  stat?: StatKey;
  adminOnly?: boolean;
  keywords?: string;
}

const GROUPS: Array<{ id: GroupId; title: Tr; icon: typeof LayoutGrid }> = [
  { id: 'city', title: { kk: 'Қала және көлік', ru: 'Город и транспорт', en: 'City & transport' }, icon: Landmark },
  { id: 'money', title: { kk: 'Қаржы', ru: 'Финансы', en: 'Money' }, icon: Wallet },
  { id: 'leisure', title: { kk: 'Демалыс', ru: 'Досуг', en: 'Leisure' }, icon: Film },
  { id: 'helper', title: { kk: 'Көмекші', ru: 'Помощник', en: 'Assistant' }, icon: Sparkles },
  { id: 'settings', title: { kk: 'Баптаулар', ru: 'Настройки', en: 'Settings' }, icon: Settings },
];

export const MORE_SERVICES: ServiceDef[] = [
  { key: 'dashboard', target: { section: 'dashboard' }, group: 'city', icon: LayoutGrid, stat: 'news', keywords: 'басты главная home сводка жаңалық новости',
    title: { kk: 'Қала бүгін', ru: 'Город сегодня', en: 'City today' },
    desc: { kk: 'Ауа райы, автобустар, жаңалықтар', ru: 'Погода, автобусы, новости', en: 'Weather, buses, news' } },
  { key: 'bus', target: { section: 'bus' }, group: 'city', icon: Bus, keywords: 'автобус аялдама остановка avtobys маршрут',
    title: { kk: 'Qala Avtobys', ru: 'Qala Avtobys', en: 'Qala Avtobys' },
    desc: { kk: 'Жақын аялдамалар, қалай жетуге болады', ru: 'Остановки рядом, как доехать', en: 'Nearby stops, trip planner' } },
  { key: 'map', target: { section: 'map' }, group: 'city', icon: Compass, keywords: 'маршрут парковка route',
    title: { kk: 'Карта', ru: 'Карта', en: 'Map' },
    desc: { kk: 'Нысандар, тұрақтар, маршрут', ru: 'Объекты, парковки, маршрут', en: 'Places, parking, routes' } },
  { key: 'traffic', target: { section: 'traffic' }, group: 'city', icon: CloudSun, stat: 'weather', keywords: 'пробки кептеліс погода weather сергек',
    title: { kk: 'Кептеліс · ауа райы', ru: 'Пробки · погода', en: 'Traffic · weather' },
    desc: { kk: 'Сергек, 7 күндік болжам', ru: 'Сергек, прогноз на 7 дней', en: 'Sergek cameras, 7-day forecast' } },
  { key: 'wallet', target: { section: 'wallet' }, group: 'money', icon: Wallet, stat: 'pay', keywords: 'pay әмиян кошелёк төлем перевод',
    title: { kk: 'Qala Pay', ru: 'Qala Pay', en: 'Qala Pay' },
    desc: { kk: 'Толтыру, аударым, тарих', ru: 'Пополнение, переводы, история', en: 'Top-ups, transfers, history' } },
  { key: 'info', target: { section: 'info' }, group: 'money', icon: Coins, keywords: 'валюта курс egov доллар',
    title: { kk: 'Валюта · eGov', ru: 'Валюты · eGov', en: 'Currency · eGov' },
    desc: { kk: 'Бағам және жадынамалар', ru: 'Курсы и памятки', en: 'Rates and how-to guides' } },
  { key: 'qino', target: { section: 'qino', href: QINO_URL }, group: 'leisure', icon: Film, stat: 'movies', keywords: 'кино фильм трейлер movie qalaqino',
    title: { kk: 'Qala Qino ↗', ru: 'Qala Qino ↗', en: 'Qala Qino ↗' },
    desc: { kk: 'Бөлек сайт: кино афишасы', ru: 'Отдельный сайт: афиша кино', en: 'Separate site: cinema listings' } },
  { key: 'qalasport', target: { section: 'sport', href: SPORT_URL }, group: 'leisure', icon: Activity, keywords: 'спорт sport qalasport',
    title: { kk: 'QalaSport ↗', ru: 'QalaSport ↗', en: 'QalaSport ↗' },
    desc: { kk: 'Бөлек сайт: спорт', ru: 'Отдельный сайт: спорт', en: 'Separate site: sport' } },
  { key: 'sport', target: { section: 'sport' }, group: 'leisure', icon: Ticket, stat: 'events', keywords: 'афиша концерт театр спорт event',
    title: { kk: 'Афиша · Спорт', ru: 'Афиша · Спорт', en: 'Events · Sport' },
    desc: { kk: 'Концерт, театр, көрме, жүгіру', ru: 'Концерты, театр, выставки, пробежки', en: 'Concerts, theatre, exhibitions, runs' } },
  { key: 'music', target: { section: 'music' }, group: 'leisure', icon: Radio, stat: 'radio', keywords: 'радио музыка radio',
    title: { kk: 'Радио', ru: 'Радио', en: 'Radio' },
    desc: { kk: 'Қазақ радиосы, Шалқар, Love Radio', ru: 'Қазақ радиосы, Шалқар, Love Radio', en: 'Qazaq Radiosy, Shalqar, Love Radio' } },
  { key: 'tv', target: { section: 'tv' }, group: 'leisure', icon: Tv, keywords: 'тв телевизор канал',
    title: { kk: 'Qala TV', ru: 'Qala TV', en: 'Qala TV' },
    desc: { kk: 'Қазақстан арналары', ru: 'Казахстанские каналы', en: 'Kazakhstan TV channels' } },
  { key: 'ai', target: { section: 'ai' }, group: 'helper', icon: Sparkles, keywords: 'ии ai көмекші помощник',
    title: { kk: 'Qala AI', ru: 'Qala AI', en: 'Qala AI' },
    desc: { kk: 'Сұрақ қойыңыз — дауыспен де', ru: 'Задайте вопрос, можно голосом', en: 'Ask anything, by voice too' } },
  { key: 'offline', target: { section: 'offline' }, group: 'settings', icon: HardDrive, keywords: 'офлайн кэш cache',
    title: { kk: 'Офлайн режим', ru: 'Офлайн-режим', en: 'Offline mode' },
    desc: { kk: 'Карта мен деректер кэші', ru: 'Кэш карты и данных', en: 'Map and data cache' } },
  { key: 'admin', target: { section: 'admin' }, group: 'settings', icon: ShieldCheck, adminOnly: true, keywords: 'админ pin m3u',
    title: { kk: 'Әкімші', ru: 'Администратор', en: 'Admin' },
    desc: { kk: 'ТВ арналары, PIN', ru: 'ТВ-каналы, PIN', en: 'TV channels, PIN' } },
];

const T = {
  more: { kk: 'Тағы', ru: 'Ещё', en: 'More' },
  all: { kk: 'Барлық сервистер', ru: 'Все сервисы', en: 'All services' },
  allShort: { kk: 'Барлығы', ru: 'Все', en: 'All' },
  sub: { kk: 'Барлық QALA сервистері', ru: 'Все сервисы QALA', en: 'Every QALA service' },
  search: { kk: 'Сервисті іздеу…', ru: 'Найти сервис…', en: 'Find a service…' },
  nothing: { kk: 'Ештеңе табылмады', ru: 'Ничего не найдено', en: 'Nothing found' },
  close: { kk: 'Жабу', ru: 'Закрыть', en: 'Close' },
  live: { kk: 'Тікелей деректер', ru: 'Живые данные', en: 'Live data' },
  sources: { kk: 'kino.kz, Tengrinews, open-meteo, radio-browser', ru: 'kino.kz, Tengrinews, open-meteo, radio-browser', en: 'kino.kz, Tengrinews, open-meteo, radio-browser' },
  sections: { kk: 'бөлім', ru: 'разделов', en: 'sections' },
  myAppeals: { kk: 'Менің өтініштерім', ru: 'Мои обращения', en: 'My appeals' },
  open: { kk: 'ашық', ru: 'открыто', en: 'open' },
  weather: { kk: 'Ауа райы · Астана', ru: 'Погода · Астана', en: 'Weather · Astana' },
  feels: { kk: 'сезіледі', ru: 'ощущается', en: 'feels like' },
  balance: { kk: 'Qala Pay балансы', ru: 'Баланс Qala Pay', en: 'Qala Pay balance' },
  testMode: { kk: 'тестілік режим', ru: 'тестовый режим', en: 'test mode' },
  cinema: { kk: 'Бүгін кинода', ru: 'Сегодня в кино', en: 'In cinemas today' },
  films: { kk: 'фильм', ru: 'фильмов', en: 'films' },
  trailers: { kk: 'трейлер', ru: 'трейлеров', en: 'trailers' },
  events: { kk: 'іс-шара', ru: 'событий', en: 'events' },
  stations: { kk: 'станция', ru: 'станций', en: 'stations' },
  news: { kk: 'жаңалық', ru: 'новостей', en: 'news' },
  loading: { kk: 'жүктелуде…', ru: 'загрузка…', en: 'loading…' },
  answered: { kk: 'жауап', ru: 'с ответом', en: 'answered' },
} satisfies Record<string, Tr>;

/* ---------------- тірі сандар ---------------- */
export interface MoreStats {
  appeals?: number;
  appealsAnswered?: number;
  temp?: number;
  feels?: number;
  weatherText?: string;
  balance?: number;
  movies?: number;
  trailers?: number;
  events?: number;
  radio?: number;
  news?: number;
}

let statsCache: { at: number; lang: MoreLang; data: MoreStats } | null = null;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin' });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function useMoreStats(active: boolean, lang: MoreLang): MoreStats {
  const [stats, setStats] = useState<MoreStats>(() => (statsCache && statsCache.lang === lang ? statsCache.data : {}));

  useEffect(() => {
    if (!active) return;
    if (statsCache && statsCache.lang === lang && Date.now() - statsCache.at < 5 * 60 * 1000) {
      setStats(statsCache.data);
      return;
    }
    let alive = true;
    const acc: MoreStats = { ...(statsCache?.data ?? {}) };
    const put = (patch: MoreStats) => {
      Object.assign(acc, patch);
      statsCache = { at: Date.now(), lang, data: { ...acc } };
      if (alive) setStats({ ...acc });
    };
    void getJson<{ temperature: number; apparentTemperature: number; description: string }>('/api/weather').then(
      (w) => w && typeof w.temperature === 'number' && put({ temp: Math.round(w.temperature), feels: Math.round(w.apparentTemperature), weatherText: w.description }),
    );
    void getJson<{ balance: number }>('/api/sys/pay/balance').then((b) => b && put({ balance: b.balance }));
    void getJson<{ events: unknown[] }>('/api/events/astana').then((e) => e && put({ events: e.events.length }));
    void getJson<{ stations: unknown[] }>('/api/radio/kz').then((r) => r && put({ radio: r.stations.length + 10 }));
    void getJson<{ items: unknown[] }>(`/api/news?lang=${lang}`).then((n) => n && put({ news: n.items.length }));
    void getJson<{ movies: Array<{ trailerUrl?: string }> }>(`/api/cinema/afisha?date=${todayIso()}`).then(
      (m) => m && m.movies.length > 0 && put({ movies: m.movies.length, trailers: m.movies.filter((x) => x.trailerUrl).length }),
    );
    return () => {
      alive = false;
    };
  }, [active, lang]);

  return stats;
}

const fmtMoney = (n: number) => `${n.toLocaleString('ru-RU')} ₸`;

function statLabel(key: StatKey | undefined, s: MoreStats, lang: MoreLang): string {
  switch (key) {
    case 'appeals':
      return s.appeals != null ? `${s.appeals} ${T.open[lang]}` : '';
    case 'weather':
      return s.temp != null ? `${s.temp > 0 ? '+' : ''}${s.temp}°` : '';
    case 'pay':
      return s.balance != null ? fmtMoney(s.balance) : '';
    case 'movies':
      return s.movies != null ? `${s.movies} ${T.films[lang]}` : '';
    case 'events':
      return s.events != null ? `${s.events} ${T.events[lang]}` : '';
    case 'radio':
      return s.radio != null ? `${s.radio} ${T.stations[lang]}` : '';
    case 'news':
      return s.news != null ? `${s.news} ${T.news[lang]}` : '';
    default:
      return '';
  }
}

// «QALA Көңіл» бөлек қосымшаға шыққандықтан, негізгі QALA-дан (десктоп/EXE)
// ойын-сауықты (Qino, Qala TV, радио) жасыруға болады: VITE_QALA_NO_FUN=1.
const NO_FUN = import.meta.env.VITE_QALA_NO_FUN === '1';
const FUN_KEYS = new Set(['qino', 'tv', 'music']);

function useVisibleServices(isAdmin: boolean, query: string, lang: MoreLang) {
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    return MORE_SERVICES.filter((s) => !s.adminOnly || isAdmin)
      .filter((s) => !NO_FUN || !FUN_KEYS.has(s.key))
      .filter((s) => {
      if (!q) return true;
      const hay = `${s.title.kk} ${s.title.ru} ${s.title.en} ${s.desc[lang]} ${s.keywords ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [isAdmin, query, lang]);
}

const isActive = (s: ServiceDef, active: QalaSection, sysTab?: string) =>
  !s.target.href &&
  s.target.section === active && (s.target.sysTab ? sysTab === s.target.sysTab : !(active === 'system' && sysTab === 'appeals_map'));

/* стеклянная иконка */
function GlassIcon({ icon: Icon, size = 'md' }: { icon: typeof LayoutGrid; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center border border-white/70 bg-white/60 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_2px_8px_rgba(60,52,40,0.08)] dark:border-white/15 dark:bg-white/10 dark:text-slate-200 ${
        size === 'sm' ? 'h-11 w-11 rounded-[14px]' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-11 w-11 rounded-[14px]'
      }`}
    >
      <Icon className={size === 'lg' ? 'h-6 w-6' : 'h-[22px] w-[22px]'} strokeWidth={1.75} />
    </span>
  );
}

/* ---------- топ түстері (Дала) ---------- */
const GROUP_TINT: Record<GroupId, { fg: string; bg: string }> = {
  city: { fg: '#0f766e', bg: 'rgba(20,145,138,0.14)' },
  money: { fg: '#a16207', bg: 'rgba(234,179,8,0.18)' },
  leisure: { fg: '#c2410c', bg: 'rgba(249,115,22,0.15)' },
  helper: { fg: '#115e59', bg: 'rgba(45,212,191,0.18)' },
  settings: { fg: '#6b5440', bg: 'rgba(134,112,90,0.16)' },
};
const cleanTitle = (s: string) => s.replace(/\s*↗\s*$/, '');

/* ================= Телефон: A нұсқасы — ортадағы Q батырмасынан шығатын белгішелер торы ================= */
export function MoreSheet({
  open,
  activeSection,
  sysTab,
  onSelect,
  onClose,
  isAdmin = false,
  lang,
}: {
  open: boolean;
  activeSection: QalaSection;
  sysTab?: string;
  onSelect: (t: MoreTarget) => void;
  onClose: () => void;
  isAdmin?: boolean;
  lang: MoreLang;
}) {
  const [query, setQuery] = useState('');
  const items = useVisibleServices(isAdmin, query, lang);
  // Жабылғанда бірден жоғалмай, төмен түсіп барып жабылады
  const [rendered, setRendered] = useState(open);
  const [leaving, setLeaving] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragStart = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setLeaving(false);
      setDragY(0);
      return;
    }
    if (!rendered) return;
    setLeaving(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setLeaving(false);
      setDragY(0);
    }, 200);
    return () => window.clearTimeout(t);
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);

  if (!rendered) return null;

  // Тұтқадан төмен тартып жабу
  const drag = {
    onTouchStart: (e: RTouchEvent) => {
      dragStart.current = e.touches[0].clientY;
    },
    onTouchMove: (e: RTouchEvent) => {
      if (dragStart.current == null) return;
      setDragY(Math.max(0, e.touches[0].clientY - dragStart.current));
    },
    onTouchEnd: () => {
      if (dragY > 90) onClose();
      else setDragY(0);
      dragStart.current = null;
    },
  };

  return (
    <div className={`fixed inset-0 z-[1100] flex items-end justify-center bg-slate-950/30 backdrop-blur-sm ${leaving ? 'qala-fade-out' : 'qala-fade-in'}`} onClick={onClose} role="dialog" aria-modal="true" aria-label={T.all[lang]} translate="no">
      <div
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: dragStart.current == null ? 'transform 0.2s' : 'none' } : undefined}
        className={`${leaving ? 'qala-sheet-down' : 'qala-sheet-up'} flex max-h-[84vh] w-full max-w-[480px] flex-col gap-3 rounded-t-[30px] border border-white/70 bg-[#f6f1e8]/88 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_-12px_40px_rgba(40,32,20,0.2)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#1b1a18]/92`}
        onClick={(e) => e.stopPropagation()}
      >
        <div {...drag} className="-mx-4 -mt-4 flex touch-none justify-center px-4 pb-1 pt-4">
          <div className="h-1.5 w-11 rounded-full bg-slate-400/50" />
        </div>
        <div {...drag} className="flex touch-none items-center justify-between gap-2">
          <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">{T.all[lang]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={T.close[lang]}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/70 bg-white/60 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            id="more-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={T.search[lang]}
            className="w-full rounded-2xl border border-white/70 bg-white/65 py-2.5 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/30 dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
          />
        </label>

        <div className="-mx-1 flex-1 space-y-4 overflow-y-auto px-1 pb-1">
          {GROUPS.map((g) => {
            const list = items.filter((s) => s.group === g.id);
            if (!list.length) return null;
            const tint = GROUP_TINT[g.id];
            return (
              <section key={g.id} className="space-y-2">
                <h4 className="px-1 text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{g.title[lang]}</h4>
                <div className="grid grid-cols-4 gap-x-2 gap-y-3">
                  {list.map((s) => {
                    const act = isActive(s, activeSection, sysTab);
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => {
                          onSelect(s.target);
                          onClose();
                        }}
                        title={s.desc[lang]}
                        className="group flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-0.5 py-1 text-center"
                      >
                        <span
                          className={`relative flex h-[52px] w-[52px] items-center justify-center rounded-[17px] border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_8px_rgba(60,52,40,0.08)] transition-transform group-active:scale-95 dark:border-white/10 ${
                            act ? 'ring-2 ring-teal-700/60 ring-offset-2 ring-offset-transparent' : ''
                          }`}
                          style={{ background: tint.bg, color: tint.fg }}
                        >
                          <Icon className="h-6 w-6" strokeWidth={1.8} />
                          {s.target.href && (
                            <ExternalLink className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-white p-[3px] text-slate-500 shadow dark:bg-slate-800" />
                          )}
                        </span>
                        <span className="line-clamp-2 w-full text-[11.5px] leading-tight font-semibold text-slate-800 dark:text-slate-200">{cleanTitle(s.title[lang])}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {!items.length && <p className="py-8 text-center text-sm text-slate-500">{T.nothing[lang]}</p>}
        </div>
      </div>
    </div>
  );
}

/* ================= Компьютер: D нұсқасы — сол жақтағы жиналатын шыны панель ================= */
export function MoreSidebar({
  activeSection,
  sysTab,
  onSelect,
  isAdmin = false,
  lang,
  collapsed,
  onToggle,
  onSearch,
  userName,
  userInitial,
  onProfile,
}: {
  activeSection: QalaSection;
  sysTab?: string;
  onSelect: (t: MoreTarget) => void;
  isAdmin?: boolean;
  lang: MoreLang;
  collapsed: boolean;
  onToggle: () => void;
  onSearch: () => void;
  userName: string;
  userInitial: string;
  onProfile: () => void;
}) {
  const items = useVisibleServices(isAdmin, '', lang);
  const ST = {
    search: { kk: 'Іздеу', ru: 'Поиск', en: 'Search' },
    collapse: { kk: 'Жию', ru: 'Свернуть', en: 'Collapse' },
    expand: { kk: 'Ашу', ru: 'Развернуть', en: 'Expand' },
  } satisfies Record<string, Tr>;

  return (
    <aside
      aria-label={T.all[lang]}
      translate="no"
      className={`qala-sidebar fixed top-3 bottom-3 left-3 z-[45] flex flex-col overflow-hidden rounded-[28px] border border-white/75 bg-[#fbf7f0]/72 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_20px_50px_rgba(40,32,20,0.14)] backdrop-blur-2xl backdrop-saturate-150 transition-[width] duration-300 ease-out dark:border-white/10 dark:bg-[#1b1a18]/80 ${
        collapsed ? 'w-[76px]' : 'w-[264px]'
      }`}
    >
      <div className={`flex items-center gap-2.5 px-4 pt-4 pb-3 ${collapsed ? 'justify-center px-0' : ''}`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-b from-[#14918a] to-[#0f766e] font-display text-lg font-extrabold text-white shadow-[0_6px_16px_rgba(15,118,110,0.35)]">
          Q
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[17px] leading-none font-extrabold tracking-tight text-slate-900 dark:text-slate-100">QALA</span>
            <span className="mt-1 block truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{T.sub[lang]}</span>
          </span>
        )}
      </div>

      <div className={`px-3 pb-2 ${collapsed ? 'px-2' : ''}`}>
        <button
          type="button"
          onClick={onSearch}
          title={ST.search[lang]}
          className={`flex h-10 w-full items-center gap-2.5 rounded-2xl border border-white/80 bg-white/60 text-[13px] font-semibold text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:bg-white/85 dark:border-white/10 dark:bg-white/10 dark:text-slate-400 ${
            collapsed ? 'justify-center' : 'px-3'
          }`}
        >
          <Search className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{ST.search[lang]}</span>
              <kbd className="rounded-md border border-slate-900/10 bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/10">Ctrl K</kbd>
            </>
          )}
        </button>
      </div>

      <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
        {GROUPS.map((g) => {
          const list = items.filter((s) => s.group === g.id);
          if (!list.length) return null;
          const tint = GROUP_TINT[g.id];
          return (
            <section key={g.id}>
              {collapsed ? (
                <div className="mx-auto my-2 h-px w-8 bg-slate-900/10 dark:bg-white/10" />
              ) : (
                <h4 className="mb-1 px-2.5 text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{g.title[lang]}</h4>
              )}
              <div className="space-y-0.5">
                {list.map((s) => {
                  const act = isActive(s, activeSection, sysTab);
                  const Icon = s.icon;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => onSelect(s.target)}
                      title={collapsed ? cleanTitle(s.title[lang]) : s.desc[lang]}
                      aria-current={act ? 'page' : undefined}
                      className={`flex h-11 w-full items-center gap-2.5 rounded-[14px] text-left transition ${collapsed ? 'justify-center' : 'px-2'} ${
                        act
                          ? 'bg-[#2a1d10] text-[#fbf3e6] shadow-[0_6px_16px_rgba(42,29,16,0.25)] dark:bg-orange-500 dark:text-slate-950'
                          : 'text-slate-800 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px]"
                        style={act ? { background: 'rgba(255,255,255,0.14)' } : { background: tint.bg, color: tint.fg }}
                      >
                        <Icon className="h-[17px] w-[17px]" strokeWidth={1.9} />
                      </span>
                      {!collapsed && (
                        <>
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{cleanTitle(s.title[lang])}</span>
                          {s.target.href && <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-50" />}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </nav>

      <div className={`flex items-center gap-2 border-t border-slate-900/5 p-3 dark:border-white/10 ${collapsed ? 'flex-col' : ''}`}>
        <button
          type="button"
          onClick={onProfile}
          title={userName}
          className={`flex min-w-0 items-center gap-2.5 rounded-2xl p-1 text-left transition hover:bg-white/70 dark:hover:bg-white/10 ${collapsed ? '' : 'flex-1'}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#334155] font-display text-sm font-extrabold text-white">{userInitial}</span>
          {!collapsed && <span className="min-w-0 truncate text-[13px] font-bold text-slate-900 dark:text-slate-100">{userName}</span>}
        </button>
        <button
          type="button"
          onClick={onToggle}
          title={collapsed ? ST.expand[lang] : ST.collapse[lang]}
          aria-label={collapsed ? ST.expand[lang] : ST.collapse[lang]}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/60 text-slate-700 transition hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}

/* ================= Компьютер: төменнен (доктан) шығатын панель, бетті ауыстырмайды ================= */
export function MorePanel({
  open,
  activeSection,
  sysTab,
  onSelect,
  onClose,
  isAdmin = false,
  lang,
}: {
  open: boolean;
  activeSection: QalaSection;
  sysTab?: string;
  onSelect: (t: MoreTarget) => void;
  onClose: () => void;
  isAdmin?: boolean;
  lang: MoreLang;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupId | 'all'>('all');
  const stats = useMoreStats(open, lang);
  const items = useVisibleServices(isAdmin, query, lang);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const t = window.setTimeout(() => document.getElementById('more-panel-search')?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', k);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;

  const go = (t: MoreTarget) => {
    onSelect(t);
    onClose();
  };
  const groups = GROUPS.filter((g) => group === 'all' || g.id === group);
  const tiles: Array<{ key: string; icon: typeof LayoutGrid; value: string; note: string; target: MoreTarget }> = [
    {
      key: 'w', icon: CloudSun, target: { section: 'traffic' },
      value: stats.temp != null ? `${stats.temp > 0 ? '+' : ''}${stats.temp}°` : '—',
      note: stats.feels != null ? `${T.feels[lang]} ${stats.feels}°` : T.weather[lang],
    },
    { key: 'n', icon: LayoutGrid, target: { section: 'dashboard' }, value: stats.news != null ? String(stats.news) : '—', note: `${T.news[lang]} · Астана` },
    { key: 'm', icon: Film, target: { section: 'qino', href: QINO_URL }, value: stats.movies != null ? String(stats.movies) : '—', note: `${T.films[lang]} · ${T.cinema[lang].toLowerCase()}` },
    { key: 'e', icon: Ticket, target: { section: 'sport' }, value: stats.events != null ? String(stats.events) : '—', note: `${T.events[lang]} · Астана` },
  ].filter((tile) => !NO_FUN || !FUN_KEYS.has(tile.target.section)) as Array<{ key: string; icon: typeof LayoutGrid; value: string; note: string; target: MoreTarget }>;

  return (
    <div className="fixed inset-0 z-[990]" translate="no">
      <button type="button" aria-label={T.close[lang]} onClick={onClose} className="absolute inset-0 cursor-default bg-slate-950/15 backdrop-blur-[3px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={T.all[lang]}
        className="qala-more-panel absolute bottom-[96px] left-1/2 flex max-h-[calc(100vh-150px)] w-[min(1100px,calc(100vw-48px))] -translate-x-1/2 flex-col gap-4 overflow-hidden rounded-[30px] border border-white/75 bg-[#f6f3ee]/80 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_30px_80px_rgba(40,32,20,0.22)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#1b1a18]/85"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-50">{T.all[lang]}</h3>
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="more-panel-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={T.search[lang]}
              className="w-full rounded-2xl border border-white/80 bg-white/65 py-2.5 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] focus:outline-none focus:ring-2 focus:ring-teal-700/30 dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[{ id: 'all' as const, title: T.allShort }, ...GROUPS].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroup(g.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  group === g.id
                    ? 'border-transparent bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'border-white/80 bg-white/55 text-slate-700 hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
                }`}
              >
                {g.title[lang]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={T.close[lang]}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/80 bg-white/60 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-1">
          {!query && group === 'all' && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {tiles.map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => go(c.target)}
                    className="flex items-center gap-3 rounded-[18px] border border-white/80 bg-white/60 px-3.5 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:bg-white/80 dark:border-white/10 dark:bg-white/10"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/60 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-white/15 dark:bg-white/10 dark:text-slate-200">
                      <Icon className="h-6 w-6" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-[22px] leading-none font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">{c.value}</span>
                      <span className="mt-1 block truncate text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">{c.note}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-5">
            {groups.map((g) => {
              const list = items.filter((s) => s.group === g.id);
              if (!list.length) return null;
              return (
                <section key={g.id} className="min-w-0">
                  <h4 className="mb-1.5 px-2 text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{g.title[lang]}</h4>
                  <div className="space-y-0.5">
                    {list.map((s) => {
                      const meta = statLabel(s.stat, stats, lang);
                      const act = isActive(s, activeSection, sysTab);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => go(s.target)}
                          title={s.desc[lang]}
                          className={`flex w-full items-center gap-3 rounded-[16px] px-2 py-2 text-left transition hover:bg-white/70 dark:hover:bg-white/10 ${act ? 'bg-white/70 dark:bg-white/10' : ''}`}
                        >
                          <GlassIcon icon={s.icon} size="lg" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14px] leading-tight font-bold text-slate-900 dark:text-slate-100">{s.title[lang]}</span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{meta || s.desc[lang]}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          {!items.length && <p className="py-8 text-center text-sm text-slate-500">{T.nothing[lang]}</p>}
        </div>
      </div>
    </div>
  );
}
