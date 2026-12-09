/**
 * «Тағы» — барлық QALA сервистері.
 *  - MoreSheet: телефон (B нұсқасы) — сипаттамасы мен тірі сандары бар тізім, төменнен шығады.
 *  - MorePanel: компьютер — доктағы «Тағы» батырмасынан төменнен шығатын панель, бет ауыспайды.
 * Түстер ұстамды, liquid glass стилі.
 */
import {
  Building2,
  Bus,
  ChevronRight,
  CloudSun,
  Coins,
  Compass,
  Film,
  HardDrive,
  Landmark,
  LayoutGrid,
  MapPin,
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
import { useEffect, useMemo, useState } from 'react';
import type { QalaSection } from '../types/qala';

export type MoreLang = 'kk' | 'ru' | 'en';
type Tr = Record<MoreLang, string>;
type GroupId = 'city' | 'money' | 'leisure' | 'helper' | 'settings';
type StatKey = 'appeals' | 'weather' | 'pay' | 'movies' | 'events' | 'radio' | 'news';

export interface MoreTarget {
  section: QalaSection;
  sysTab?: 'appeals_map';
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
  { key: 'system', target: { section: 'system' }, group: 'city', icon: Landmark, stat: 'appeals', keywords: 'өтініш обращение appeal eotinish',
    title: { kk: 'Qala Жүйе', ru: 'Qala Жүйе', en: 'Qala Жүйе' },
    desc: { kk: 'Өтініштер, аудандар, статистика', ru: 'Обращения, районы, статистика', en: 'Appeals, districts, statistics' } },
  { key: 'appeals_map', target: { section: 'system', sysTab: 'appeals_map' }, group: 'city', icon: MapPin, keywords: 'карта өтініш map',
    title: { kk: 'Өтініштер картасы', ru: 'Карта обращений', en: 'Appeals map' },
    desc: { kk: 'Астана бойынша барлық өтініш', ru: 'Все обращения Астаны на карте', en: 'All Astana appeals on a map' } },
  { key: 'map', target: { section: 'map' }, group: 'city', icon: Compass, keywords: 'маршрут парковка route',
    title: { kk: 'Карта', ru: 'Карта', en: 'Map' },
    desc: { kk: 'Нысандар, тұрақтар, маршрут', ru: 'Объекты, парковки, маршрут', en: 'Places, parking, routes' } },
  { key: 'bus', target: { section: 'bus' }, group: 'city', icon: Bus, keywords: 'автобус аялдама остановка',
    title: { kk: 'Автобустар', ru: 'Автобусы', en: 'Buses' },
    desc: { kk: 'Бағыттар мен аялдамалар', ru: 'Маршруты и остановки', en: 'Routes and stops' } },
  { key: 'traffic', target: { section: 'traffic' }, group: 'city', icon: CloudSun, stat: 'weather', keywords: 'пробки кептеліс погода weather сергек',
    title: { kk: 'Кептеліс · ауа райы', ru: 'Пробки · погода', en: 'Traffic · weather' },
    desc: { kk: 'Сергек, 7 күндік болжам', ru: 'Сергек, прогноз на 7 дней', en: 'Sergek cameras, 7-day forecast' } },
  { key: 'uy', target: { section: 'uy' }, group: 'city', icon: Building2, keywords: 'пәтер квартира жильё home',
    title: { kk: 'Баспана', ru: 'Жильё', en: 'Housing' },
    desc: { kk: 'Пәтерлер картада, салыстыру', ru: 'Квартиры на карте, сравнение', en: 'Flats on the map, comparison' } },
  { key: 'wallet', target: { section: 'wallet' }, group: 'money', icon: Wallet, stat: 'pay', keywords: 'pay әмиян кошелёк төлем перевод',
    title: { kk: 'Qala Pay', ru: 'Qala Pay', en: 'Qala Pay' },
    desc: { kk: 'Толтыру, аударым, тарих', ru: 'Пополнение, переводы, история', en: 'Top-ups, transfers, history' } },
  { key: 'info', target: { section: 'info' }, group: 'money', icon: Coins, keywords: 'валюта курс egov доллар',
    title: { kk: 'Валюта · eGov', ru: 'Валюты · eGov', en: 'Currency · eGov' },
    desc: { kk: 'Бағам және жадынамалар', ru: 'Курсы и памятки', en: 'Rates and how-to guides' } },
  { key: 'qino', target: { section: 'qino' }, group: 'leisure', icon: Film, stat: 'movies', keywords: 'кино фильм трейлер movie',
    title: { kk: 'Qino', ru: 'Qino', en: 'Qino' },
    desc: { kk: 'kino.kz афишасы, трейлерлер', ru: 'Афиша kino.kz, трейлеры', en: 'kino.kz listings, trailers' } },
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
  { key: 'dashboard', target: { section: 'dashboard' }, group: 'helper', icon: LayoutGrid, stat: 'news', keywords: 'сводка жаңалық новости',
    title: { kk: 'Күн қорытындысы', ru: 'Сводка дня', en: 'Daily summary' },
    desc: { kk: 'Виджеттер, жаңалықтар, жоспарлар', ru: 'Виджеты, новости, планы', en: 'Widgets, news, plans' } },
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
    void getJson<{ requests: Array<{ status: string; admin_comment?: string }>; summary: { review: number; in_progress: number } }>('/api/sys/requests').then(
      (r) => r && put({ appeals: r.summary.review + r.summary.in_progress, appealsAnswered: r.requests.filter((x) => x.status === 'resolved' || x.status === 'rejected').length }),
    );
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

function LiveMeta({ text }: { text: string }) {
  if (!text) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800/80 dark:text-teal-200/80">
      <span className="h-1.5 w-1.5 rounded-full bg-teal-700/60 dark:bg-teal-300/70" />
      {text}
    </span>
  );
}

/* ================= Телефон: B нұсқасы ================= */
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
  const stats = useMoreStats(open, lang);
  const items = useVisibleServices(isAdmin, query, lang);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-slate-950/30 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={T.all[lang]} translate="no">
      <div
        className="flex max-h-[86vh] w-full max-w-[480px] flex-col gap-3 rounded-t-[28px] border border-white/70 bg-[#f5f2ec]/85 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_-12px_40px_rgba(40,32,20,0.18)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#1b1a18]/90"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1.5 w-11 rounded-full bg-slate-400/50" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">{T.more[lang]}</h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{T.sub[lang]}</p>
          </div>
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
            className="w-full rounded-2xl border border-white/70 bg-white/60 py-2.5 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/30 dark:border-white/10 dark:bg-white/10 dark:text-slate-100"
          />
        </label>

        <div className="-mx-1 flex-1 space-y-3 overflow-y-auto px-1 pb-1">
          {GROUPS.map((g) => {
            const list = items.filter((s) => s.group === g.id);
            if (!list.length) return null;
            return (
              <section key={g.id} className="space-y-1.5">
                <h4 className="px-1 text-[10.5px] font-extrabold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400">{g.title[lang]}</h4>
                <div className="overflow-hidden rounded-[18px] border border-white/80 bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/10 dark:bg-white/5">
                  {list.map((s, i) => {
                    const meta = statLabel(s.stat, stats, lang);
                    const act = isActive(s, activeSection, sysTab);
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => {
                          onSelect(s.target);
                          onClose();
                        }}
                        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/50 dark:hover:bg-white/10 ${
                          i ? 'border-t border-slate-900/5 dark:border-white/5' : ''
                        } ${act ? 'bg-white/60 dark:bg-white/10' : ''}`}
                      >
                        <GlassIcon icon={s.icon} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13.5px] font-bold text-slate-900 dark:text-slate-100">{s.title[lang]}</span>
                          <span className="block truncate text-[11.5px] text-slate-500 dark:text-slate-400">{s.desc[lang]}</span>
                        </span>
                        <LiveMeta text={meta} />
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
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
    { key: 'a', icon: Landmark, target: { section: 'system' }, value: stats.appeals != null ? String(stats.appeals) : '—', note: `${T.myAppeals[lang]} · ${T.open[lang]}` },
    {
      key: 'w', icon: CloudSun, target: { section: 'traffic' },
      value: stats.temp != null ? `${stats.temp > 0 ? '+' : ''}${stats.temp}°` : '—',
      note: stats.feels != null ? `${T.feels[lang]} ${stats.feels}°` : T.weather[lang],
    },
    { key: 'm', icon: Film, target: { section: 'qino' }, value: stats.movies != null ? String(stats.movies) : '—', note: `${T.films[lang]} · ${T.cinema[lang].toLowerCase()}` },
    { key: 'e', icon: Ticket, target: { section: 'sport' }, value: stats.events != null ? String(stats.events) : '—', note: `${T.events[lang]} · Астана` },
  ].filter((tile) => !NO_FUN || !FUN_KEYS.has((tile.target as { section?: string }).section ?? ''));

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
