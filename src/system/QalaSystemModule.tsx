import {
  ArrowLeft,
  BarChart3,
  Bot,
  ChevronRight,
  ClipboardList,
  CloudSun,
  ExternalLink,
  FileDown,
  History,
  Home,
  Images,
  Activity,
  Megaphone,
  MessageCircle,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Newspaper,
  Scale,
  Sparkles,
  Search,
  Send,
  ShieldCheck,
  Inbox,
  MapPinned,
  UserRound,
  Wind,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUiLang } from '../i18n';
import type { FormEvent } from 'react';
import { AdminView } from './AdminView';
import { ExecutorView } from './ExecutorView';
import { AiView } from './AiView';
import { ApiError, api, fmtDate, formatPhone, isStrongPassword, isValidPhone } from './api';
import type { CitizenRequest, District, SysUser } from './api';
import { CompareView } from './CompareView';
import { AssistView } from './AssistView';
import { PetitionsView } from './PetitionsView';
import { GalleryView } from './GalleryView';
import { InsightsView } from './InsightsView';
import { SysContext, useSys } from './context';
import type { CompareResult, SysTab } from './context';
import { HistoryView } from './HistoryView';
import { DICTS } from './i18n';
import type { SysLang } from './i18n';
import { ObjectsView } from './ObjectsView';
import { QuizView } from './QuizView';
import { ReportsView } from './ReportsView';
import { RequestsView } from './RequestsView';
import { StatsView } from './StatsView';
import { Badge, Field, btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

const COMPARE_KEY = 'qala_sys_last_compare';

export function QalaSystemModule({
  user,
  setUser,
  lang,
  onLogout,
  onClose,
  onOpenSection,
  initialTab = 'home',
  profileOnly = false,
}: {
  /** Тұрғындарға тек профиль (аудан мен өтініштер QALA-дан алынды) */
  profileOnly?: boolean;
  user: SysUser;
  setUser: (u: SysUser) => void;
  lang: SysLang;
  onLogout: () => void;
  onClose: () => void;
  onOpenSection?: (section: 'uy' | 'map') => void;
  initialTab?: SysTab;
}) {
  const t = DICTS[lang];
  const citizenProfileOnly = profileOnly && user.role !== 'admin' && user.role !== 'executor';
  const startTab: SysTab = citizenProfileOnly
    ? 'profile'
    : user.role === 'executor' && (initialTab === 'home' || initialTab === 'requests')
    ? 'work'
    : initialTab;
  const [tab, setTab] = useState<SysTab>(startTab);
  useEffect(() => setTab(startTab), [startTab]);
  const [trail, setTrail] = useState<SysTab[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [smtp, setSmtp] = useState(false);
  const [focusObjectId, setFocusObjectId] = useState<number | null>(null);
  const [focusAppealId, setFocusAppealId] = useState<number | null>(null);
  const [lastCompare, setLastCompareState] = useState<CompareResult | null>(() => {
    try {
      const raw = window.sessionStorage.getItem(COMPARE_KEY);
      return raw ? (JSON.parse(raw) as CompareResult) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    api<{ districts: District[]; smtp: boolean }>('/api/sys/meta', { auth: false })
      .then((m) => {
        setDistricts(m.districts);
        setSmtp(m.smtp);
      })
      .catch(() => undefined);
  }, []);

  const go = useCallback(
    (next: SysTab, opts?: { focusObjectId?: number; focusAppealId?: number }) => {
      if (opts?.focusObjectId) setFocusObjectId(opts.focusObjectId);
      setFocusAppealId(opts?.focusAppealId ?? null);
      setTab((cur) => {
        if (cur !== next) setTrail((tr) => [...tr.slice(-15), cur]);
        return next;
      });
    },
    []
  );
  const back = () => {
    if (citizenProfileOnly) {
      onClose();
      return;
    }
    setTrail((tr) => {
      const prev = tr[tr.length - 1];
      if (prev) setTab(prev);
      else setTab('home');
      return tr.slice(0, -1);
    });
  };

  const ctx = useMemo(
    () => ({
      user,
      setUser,
      lang,
      t,
      districts,
      districtName: (id: string) => {
        const d = districts.find((x) => x.id === id);
        return d ? (lang === 'kk' ? d.kk : d.ru) : id;
      },
      go,
      logout: onLogout,
      lastCompare,
      setLastCompare: (r: CompareResult) => {
        setLastCompareState(r);
        try {
          window.sessionStorage.setItem(COMPARE_KEY, JSON.stringify(r));
        } catch {
          // ignore
        }
      },
      focusObjectId,
      focusAppealId,
      smtp,
    }),
    [user, setUser, lang, t, districts, go, onLogout, lastCompare, focusObjectId, focusAppealId, smtp]
  );

  const isExecutor = user.role === 'executor';
  const nav: Array<{ id: SysTab; label: string; icon: typeof Home; admin?: boolean; executor?: boolean; citizen?: boolean }> = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'work', label: t.work, icon: Inbox, executor: true },
    { id: 'quiz', label: t.quiz, icon: Sparkles, citizen: true },
    { id: 'profile', label: t.profile, icon: UserRound },
    { id: 'requests', label: t.requests, icon: ClipboardList, citizen: true },
    { id: 'appeals_map', label: lang === 'kk' ? 'Өтініштер картасы' : 'Карта обращений', icon: MapPinned },
    { id: 'map', label: t.map, icon: MapIcon },
    { id: 'search', label: t.search, icon: Search },
    { id: 'stats', label: t.stats, icon: BarChart3 },
    { id: 'compare', label: t.compare, icon: Scale, citizen: true },
    { id: 'ai', label: t.ai, icon: Bot },
    { id: 'assist', label: lang === 'kk' ? 'QALA-бот' : lang === 'ru' ? 'QALA-бот' : 'QALA-bot', icon: MessageCircle, citizen: true },
    { id: 'petitions', label: lang === 'kk' ? 'Петициялар' : lang === 'ru' ? 'Петиции' : 'Petitions', icon: Megaphone },
    { id: 'gallery', label: lang === 'kk' ? 'Дейін/кейін' : lang === 'ru' ? 'До/После' : 'Before/After', icon: Images },
    { id: 'insights', label: lang === 'kk' ? 'Аналитика' : lang === 'ru' ? 'Аналитика' : 'Insights', icon: Activity, admin: true },
    { id: 'history', label: t.history, icon: History },
    { id: 'reports', label: t.reports, icon: FileDown },
    { id: 'admin', label: t.admin, icon: ShieldCheck, admin: true },
  ];
  const visibleNav = citizenProfileOnly
    ? nav.filter((n) => n.id === 'profile')
    : nav.filter((n) => (!n.admin || user.role === 'admin') && (!n.executor || isExecutor) && (!n.citizen || !isExecutor));
  const current = nav.find((n) => n.id === tab)!;

  return (
    <SysContext.Provider value={ctx}>
      <div className="flex flex-col gap-4">
        {/* Бөлімдер навигациясы — «Дала» стиліндегі шыны таспа */}
        <div className="liquid-glass flex items-center gap-1.5 rounded-[26px] p-2">
          <button
            type="button"
            onClick={back}
            disabled={!citizenProfileOnly && tab === 'home' && !trail.length}
            aria-label={t.back}
            title={t.back}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[18px] text-slate-700 hover:bg-white/60 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
          <nav aria-label={t.appTitle} className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {visibleNav.map((n) => {
              const Icon = n.icon;
              const active = n.id === tab;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-[18px] px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? 'bg-slate-900 text-white shadow-md dark:bg-orange-500 dark:text-slate-950' : 'text-slate-700 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t.logoutConfirm)) onLogout();
            }}
            aria-label={t.logout}
            title={t.logout}
            className="hidden h-11 w-11 shrink-0 items-center justify-center sm:flex rounded-[18px] text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={tab === 'home' || citizenProfileOnly ? onClose : () => go('home')}
            aria-label={t.close}
            title={tab === 'home' ? t.closeSystem : t.close}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[18px] text-slate-500 hover:bg-white/60 dark:hover:bg-white/10"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <section className="min-w-0 space-y-4">
          {tab === 'home' && <HomeView onOpenHomes={onOpenSection ? () => onOpenSection('uy') : undefined} />}
          {tab === 'quiz' && (
            <QuizView
              lang={lang}
              onOpenCompare={() => go('compare')}
              onOpenMap={() => go('map')}
              onOpenHomes={onOpenSection ? () => onOpenSection('uy') : undefined}
            />
          )}
          {tab === 'profile' && <ProfileView />}
          {tab === 'requests' && <RequestsView initialView="list" />}
          {tab === 'appeals_map' && <RequestsView initialView="map" />}
          {tab === 'map' && <ObjectsView mode="map" />}
          {tab === 'search' && <ObjectsView mode="search" />}
          {tab === 'stats' && <StatsView />}
          {tab === 'compare' && <CompareView />}
          {tab === 'ai' && <AiView />}
          {tab === 'assist' && <AssistView />}
          {tab === 'petitions' && <PetitionsView />}
          {tab === 'gallery' && <GalleryView />}
          {tab === 'insights' && (user.role === 'admin' ? <InsightsView /> : <div className={card}>{t.onlyAdmin}</div>)}
          {tab === 'history' && <HistoryView />}
          {tab === 'reports' && <ReportsView />}
          {tab === 'work' && (isExecutor || user.role === 'admin' ? <ExecutorView /> : <div className={card}>{t.onlyAdmin}</div>)}
          {tab === 'admin' && (user.role === 'admin' ? <AdminView /> : <div className={card}>{t.onlyAdmin}</div>)}
        </section>
      </div>
    </SysContext.Provider>
  );
}

/* ---------------- Басты бет ---------------- */

function HomeView({ onOpenHomes }: { onOpenHomes?: () => void }) {
  const { t, lang, go, user } = useSys();
  const isExecutor = user.role === 'executor';
  const [weather, setWeather] = useState<{ temperature: number | null; apparentTemperature: number | null; windSpeed: number | null; description: string; stale?: boolean } | null>(null);
  const [openCount, setOpenCount] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/weather')
      .then((r) => r.json())
      .then(setWeather)
      .catch(() => undefined);
    api<{ requests: CitizenRequest[]; summary: { review: number; in_progress: number } }>(isExecutor ? '/api/sys/requests?all=1&status=review' : '/api/sys/requests')
      .then((r) => setOpenCount(r.summary.review + r.summary.in_progress))
      .catch(() => undefined);
  }, [isExecutor]);

  const quick: Array<{ label: string; tab?: Parameters<typeof go>[0]; href?: string }> = [
    isExecutor ? { label: t.work, tab: 'work' } : { label: t.newRequest, tab: 'requests' },
    { label: lang === 'kk' ? 'Өтініштер картасы' : 'Карта обращений', tab: 'appeals_map' },
    { label: t.map, tab: 'map' },
    { label: t.compare, tab: 'compare' },
    { label: t.ai, tab: 'ai' },
    { label: 'eGov.kz', href: 'https://egov.kz' },
    { label: 'iKomek 109', href: 'https://109.kz' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div className="liquid-glass relative flex min-h-[280px] flex-col justify-end gap-4 overflow-hidden rounded-[32px] p-6 sm:p-9 xl:col-span-2">
        <div aria-hidden="true" className="steppe-ornament absolute right-8 top-8 hidden h-[110px] w-[240px] opacity-35 md:block" />
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-sky-600 dark:text-sky-300">{t.heroKicker}</p>
        <h1 className="max-w-[520px] font-display text-3xl font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">{t.heroTitle}</h1>
        <p className="max-w-xl text-sm text-slate-600 dark:text-slate-300">{t.heroText}</p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => go('quiz')} className="inline-flex min-h-[48px] items-center gap-2 rounded-[18px] bg-sky-600 px-6 text-sm font-extrabold text-white shadow-md hover:bg-sky-700">
            <Sparkles className="h-4 w-4" /> {t.heroQuiz} →
          </button>
          <button type="button" onClick={() => go('compare')} className="min-h-[48px] rounded-[18px] bg-white/70 px-6 text-sm font-bold text-slate-900 hover:bg-white dark:bg-white/10 dark:text-slate-100">
            {t.compare}
          </button>
          {onOpenHomes && (
            <button type="button" onClick={onOpenHomes} className="min-h-[48px] rounded-[18px] bg-white/70 px-6 text-sm font-bold text-slate-900 hover:bg-white dark:bg-white/10 dark:text-slate-100">
              {t.heroHomes}
            </button>
          )}
        </div>
      </div>
      <BestDistrictCard />
      <div className={`${card} xl:col-span-2`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 p-4 text-white">
            <p className="flex items-center gap-1.5 text-xs font-semibold opacity-90">
              <CloudSun className="h-4 w-4" /> {t.weather} · Астана
            </p>
            {weather && weather.temperature == null ? (
              <p className="mt-3 text-sm opacity-90">{lang === 'kk' ? 'Ауа райы туралы дерек жоқ — интернетті тексеріңіз' : 'Нет данных о погоде — проверьте интернет'}</p>
            ) : weather && weather.temperature != null ? (
              <>
                <p className="mt-2 font-display text-4xl font-extrabold tabular-nums">{weather.temperature > 0 ? '+' : ''}{weather.temperature}°</p>
                <p className="text-sm opacity-90" data-i18n-force>{weather.description}</p>
                <p className="mt-1 flex items-center gap-3 text-xs opacity-80">
                  <span>{t.feels} {weather.apparentTemperature}°</span>
                  <span className="inline-flex items-center gap-1"><Wind className="h-3 w-3" />{weather.windSpeed} м/с</span>
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm opacity-80">…</p>
            )}
          </div>
          <button type="button" onClick={() => go(isExecutor ? 'work' : 'requests')} className="rounded-2xl bg-white/70 p-4 text-left hover:bg-white dark:bg-white/10 dark:hover:bg-white/15">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <ClipboardList className="h-4 w-4" /> {isExecutor ? t.work : t.myOpenRequests}
            </p>
            <p className="mt-2 font-display text-4xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{openCount ?? '…'}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400">
              {t.requests} <ChevronRight className="h-3 w-3" />
            </p>
          </button>
        </div>

        <h3 className="mt-5 mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.quickLinks}</h3>
        <div className="flex flex-wrap gap-2">
          {quick.map((q) =>
            q.href ? (
              <a key={q.label} href={q.href} target="_blank" rel="noreferrer" className={`${btnGhost} text-xs`}>
                {q.label} <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <button key={q.label} type="button" onClick={() => go(q.tab!)} className={`${btnGhost} text-xs`}>
                {q.label}
              </button>
            )
          )}
        </div>
      </div>

      <LiveNews />
    </div>
  );
}

/* ---------------- Жаңалықтар: ашық дереккөздер (Tengrinews, Kazinform) ---------------- */
type LiveNewsItem = { id: string; title: string; text: string; url: string; image: string; source: string; publishedAt: string; category: string; astana: boolean };
type NewsCat = 'all' | 'astana' | 'kazakhstan' | 'sport' | 'world' | 'auto' | 'health' | 'society';

function timeAgo(iso: string, lang: 'kk' | 'ru' | 'en') {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (!iso || Number.isNaN(min)) return '';
  if (lang === 'en') return min < 60 ? `${min} min ago` : min < 1440 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} d ago`;
  if (lang === 'kk') return min < 60 ? `${min} мин бұрын` : min < 1440 ? `${Math.round(min / 60)} сағ бұрын` : `${Math.round(min / 1440)} күн бұрын`;
  return min < 60 ? `${min} мин назад` : min < 1440 ? `${Math.round(min / 60)} ч назад` : `${Math.round(min / 1440)} дн назад`;
}

function LiveNews() {
  const { t, lang } = useSys();
  const ui = useUiLang();
  const feedLang: 'kk' | 'ru' | 'en' = ui === 'en' ? 'en' : lang;
  const [cat, setCat] = useState<NewsCat>('all');
  const [data, setData] = useState<{ items: LiveNewsItem[]; counts: Record<string, number>; stale: boolean; isLive: boolean; sources: string[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(8);

  const load = useCallback(
    async (refresh = false) => {
      setLoading(true);
      try {
        const r = await api<{ items: LiveNewsItem[]; counts: Record<string, number>; stale: boolean; isLive: boolean; sources: string[] }>(
          `/api/news?lang=${feedLang}&cat=${cat}${refresh ? '&refresh=1' : ''}`,
        );
        setData(r);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    },
    [feedLang, cat],
  );

  useEffect(() => {
    setLimit(8);
    load();
  }, [load]);

  const cats: Array<{ id: NewsCat; kk: string; ru: string }> = [
    { id: 'all', kk: 'Барлығы', ru: 'Все' },
    { id: 'astana', kk: 'Астана', ru: 'Астана' },
    { id: 'kazakhstan', kk: 'Қазақстан', ru: 'Казахстан' },
    { id: 'sport', kk: 'Спорт', ru: 'Спорт' },
    { id: 'world', kk: 'Әлем', ru: 'Мир' },
    { id: 'auto', kk: 'Авто', ru: 'Авто' },
    { id: 'health', kk: 'Денсаулық', ru: 'Здоровье' },
  ];
  const items = data?.items ?? [];

  return (
    <div className={`${card} flex flex-col`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Newspaper className="h-4 w-4" /> {lang === 'kk' ? 'Жаңалықтар' : 'Новости'}
          {data?.isLive && !data.stale && <span className="h-2 w-2 rounded-full bg-emerald-500" title="LIVE" />}
        </h3>
        <button type="button" onClick={() => load(true)} disabled={loading} className="text-[11px] font-semibold text-sky-700 hover:underline disabled:opacity-50 dark:text-sky-300">
          {loading ? '…' : lang === 'kk' ? 'Жаңарту' : 'Обновить'}
        </button>
      </div>
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {cats
          .filter((c) => c.id === 'all' || (data?.counts?.[c.id] ?? 1) > 0)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${cat === c.id ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/70 text-slate-700 hover:bg-white dark:bg-white/10 dark:text-slate-200'}`}
            >
              {lang === 'kk' ? c.kk : c.ru}
              {c.id !== 'all' && data?.counts?.[c.id] ? <span className="ml-1 opacity-60">{data.counts[c.id]}</span> : null}
            </button>
          ))}
      </div>
      {data?.stale && (
        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
          {lang === 'kk' ? 'Дереккөз уақытша қолжетімсіз — соңғы сақталған жаңалықтар.' : 'Источник временно недоступен — показаны последние сохранённые новости.'}
        </p>
      )}
      {loading && !items.length ? (
        <p className="py-6 text-center text-xs text-slate-500">{lang === 'kk' ? 'Жүктелуде…' : 'Загрузка…'}</p>
      ) : !items.length ? (
        <p className="py-6 text-center text-xs text-slate-500">{lang === 'kk' ? 'Бұл бөлімде жаңалық жоқ' : 'В этом разделе пока нет новостей'}</p>
      ) : (
        <ul className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1" translate="no">
          {items.slice(0, limit).map((n) => {
            const body = (
              <>
                {n.image && <img src={n.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-20 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">{n.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {n.source} · {timeAgo(n.publishedAt, feedLang)}
                  </p>
                </div>
              </>
            );
            return (
              <li key={n.id}>
                {n.url ? (
                  <a href={n.url} target="_blank" rel="noreferrer" title={n.text} className="flex gap-3 rounded-2xl bg-white/60 p-2.5 transition hover:bg-white dark:bg-white/5 dark:hover:bg-white/10">
                    {body}
                  </a>
                ) : (
                  <div className="flex gap-3 rounded-2xl bg-white/60 p-2.5 dark:bg-white/5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {items.length > limit && (
        <button type="button" onClick={() => setLimit((x) => x + 10)} className="mt-2 rounded-xl bg-white/60 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white dark:bg-white/5 dark:text-slate-200">
          {lang === 'kk' ? `Тағы көрсету (${items.length - limit})` : `Показать ещё (${items.length - limit})`}
        </button>
      )}
      {data?.sources?.length ? (
        <p className="mt-2 text-[10px] text-slate-400">
          {lang === 'kk' ? 'Дереккөз' : 'Источник'}: <span translate="no">{data.sources.join(', ')}</span>
        </p>
      ) : null}
    </div>
  );
}

/* ---------------- «Саған лайық» карточкасы (соңғы тест нәтижесі) ---------------- */
function BestDistrictCard() {
  const { t, lang, go } = useSys();
  const last = (() => {
    try {
      const raw = window.localStorage.getItem('qala_last_quiz');
      return raw ? (JSON.parse(raw) as { kk: string; ru: string; match: number; reasons: Array<{ kk: string; ru: string }> }) : null;
    } catch {
      return null;
    }
  })();
  return (
    <div className="flex min-h-[280px] flex-col justify-between gap-3 rounded-[32px] border border-white/35 bg-sky-600/90 p-7 text-white shadow-lg backdrop-blur-xl">
      <p className="text-sm font-bold opacity-85">{t.bestForYou}</p>
      {last ? (
        <>
          <div>
            <p className="font-display text-5xl font-extrabold leading-none">{lang === 'kk' ? last.kk : last.ru}</p>
            <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums">{last.match}%</p>
          </div>
          <p className="text-sm opacity-90">{last.reasons.map((r) => r[lang]).join(' · ')}</p>
        </>
      ) : (
        <p className="font-display text-2xl font-extrabold leading-tight">{t.bestEmpty}</p>
      )}
      <button type="button" onClick={() => go('quiz')} className="self-start text-sm font-bold text-white underline-offset-4 hover:underline">
        {last ? t.bestRetake : t.heroQuiz} →
      </button>
    </div>
  );
}

/* ---------------- Профиль ---------------- */
function ProfileView() {
  const { t, lang, user, setUser, districts, districtName } = useSys();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ fullName: user.fullName, phone: formatPhone(user.phone), district: user.district });
  const [p, setP] = useState({ current: '', next: '', next2: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.fullName.trim().length < 3) er.fullName = t.emptyField;
    if (!isValidPhone(f.phone)) er.phone = t.badPhone;
    if (!f.district) er.district = t.chooseDistrict;
    setErrors(er);
    if (Object.keys(er).length) return toast('warning', Object.values(er)[0]);
    setBusy(true);
    try {
      const r = await api<{ user: SysUser }>('/api/sys/profile', { method: 'PUT', body: f });
      setUser(r.user);
      setEditing(false);
      toast('success', t.saved);
    } catch (err) {
      toast('error', (err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!p.current && user.passwordSet !== false) er.current = t.emptyField;
    if (!isStrongPassword(p.next)) er.next = t.weakPassword;
    if (p.next !== p.next2) er.next2 = t.passwordsMismatch;
    setErrors(er);
    if (Object.keys(er).length) return toast('warning', Object.values(er)[0]);
    setBusy(true);
    try {
      const r = await api<{ user: SysUser }>('/api/sys/profile/password', { method: 'PUT', body: { currentPassword: p.current, newPassword: p.next } });
      if (r.user) setUser(r.user);
      setP({ current: '', next: '', next2: '' });
      toast('success', t.passwordChanged);
    } catch (err) {
      const ae = err as ApiError;
      setErrors({ [ae.field === 'currentPassword' ? 'current' : 'next']: ae.message });
      toast('error', ae.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className={card}>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 font-display text-2xl font-extrabold text-white">
            {user.fullName.charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{user.fullName}</p>
            <Badge tone={user.role === 'admin' ? 'rose' : user.role === 'executor' ? 'amber' : 'sky'}>{user.role === 'admin' ? t.roleAdmin : user.role === 'executor' ? t.roleExecutor : t.roleUser}</Badge>
          </div>
        </div>
        {!editing ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-slate-500">{t.email}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{user.email}</dd>
              <dt className="text-slate-500">{t.phone}</dt>
              <dd className="font-medium font-mono text-slate-900 dark:text-slate-100">{formatPhone(user.phone)}</dd>
              <dt className="text-slate-500">{t.district}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{districtName(user.district)}</dd>
              <dt className="text-slate-500">{t.memberSince}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{fmtDate(user.createdAt, lang, false)}</dd>
            </dl>
            <button type="button" className={`${btnPrimary} mt-4`} onClick={() => setEditing(true)}>
              {t.editProfile}
            </button>
          </>
        ) : (
          <form onSubmit={saveProfile} className="space-y-3" noValidate>
            <Field label={t.fullName} error={errors.fullName} required>
              <input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} className={inputCls} />
            </Field>
            <Field label={t.phone} error={errors.phone} required>
              <input value={f.phone} onChange={(e) => setF({ ...f, phone: formatPhone(e.target.value) })} className={inputCls} />
            </Field>
            <Field label={t.district} error={errors.district} required>
              <select value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} className={inputCls}>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'kk' ? d.kk : d.ru}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={btnPrimary}>{t.save}</button>
              <button type="button" className={btnGhost} onClick={() => { setEditing(false); setF({ fullName: user.fullName, phone: formatPhone(user.phone), district: user.district }); }}>
                {t.cancel}
              </button>
            </div>
          </form>
        )}
      </div>

      <form onSubmit={changePassword} className={`${card} space-y-3`} noValidate>
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <KeyRound className="h-4 w-4" /> {t.changePassword}
        </h3>
        {user.passwordSet === false ? (
          <p className="rounded-2xl bg-sky-50 p-3 text-xs text-sky-900 dark:bg-sky-950/60 dark:text-sky-100">{t.tgPasswordNotSet}</p>
        ) : (
          <Field label={t.currentPassword} error={errors.current} required>
            <input type="password" autoComplete="current-password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} className={inputCls} />
          </Field>
        )}
        <Field label={t.newPassword} error={errors.next} hint={t.passwordRule} required>
          <input type="password" autoComplete="new-password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} className={inputCls} />
        </Field>
        <Field label={t.passwordRepeat} error={errors.next2} required>
          <input type="password" autoComplete="new-password" value={p.next2} onChange={(e) => setP({ ...p, next2: e.target.value })} className={inputCls} />
        </Field>
        <button type="submit" disabled={busy} className={btnPrimary}>{t.save}</button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.forgot} → {t.logout} → «{t.forgot}» ({t.code})
        </p>
      </form>

      <TelegramCard />
    </div>
  );
}

type TgStatus = { configured: boolean; running: boolean; botUsername: string; linked: boolean; tgUsername: string; linkedAt: string };

function TelegramCard() {
  const { t, lang } = useSys();
  const toast = useToast();
  const [st, setSt] = useState<TgStatus | null>(null);
  const [link, setLink] = useState<{ code: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<TgStatus>('/api/sys/telegram');
      setSt(r);
      return r;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Код көрсетіліп тұрғанда байланысты күтеміз
  useEffect(() => {
    if (!link) return;
    const id = window.setInterval(async () => {
      const r = await load();
      if (r?.linked) {
        setLink(null);
        toast('success', t.tgLinkedToast);
      }
    }, 3000);
    const stop = window.setTimeout(() => setLink(null), 10 * 60 * 1000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(stop);
    };
  }, [link, load, toast, t.tgLinkedToast]);

  const connect = async () => {
    setBusy(true);
    try {
      setLink(await api<{ code: string; url: string }>('/api/sys/telegram/link', { method: 'POST' }));
    } catch (err) {
      toast('error', (err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm(t.tgUnlinkConfirm)) return;
    setBusy(true);
    try {
      setSt(await api<TgStatus>('/api/sys/telegram', { method: 'DELETE' }));
      toast('success', t.saved);
    } catch (err) {
      toast('error', (err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${card} space-y-3 xl:col-span-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Send className="h-4 w-4 text-sky-500" /> {t.tgTitle}
          {st?.botUsername && (
            <span translate="no" className="font-mono text-xs font-medium text-slate-500">
              @{st.botUsername}
            </span>
          )}
        </h3>
        {st?.linked && <Badge tone="emerald">{t.tgLinked}</Badge>}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">{t.tgDesc}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t.tgFeatures}</p>

      {st && !st.configured && <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-100">{t.tgNotConfigured}</p>}
      {st?.configured && !st.botUsername && !st.linked && (
        <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-100">{t.tgOffline}</p>
      )}

      {st?.linked ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-slate-700 dark:text-slate-200">
            ✅ {t.tgLinked}:{' '}
            <b translate="no">{st.tgUsername ? `@${st.tgUsername.replace(/^@/, '')}` : 'Telegram'}</b> · {fmtDate(st.linkedAt, lang, false)}
          </span>
          <button type="button" disabled={busy} className={btnGhost} onClick={disconnect}>
            {t.tgUnlink}
          </button>
        </div>
      ) : link ? (
        <div className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-3 dark:border-sky-800 dark:bg-sky-950/40">
          {link.url && (
            <a href={link.url} target="_blank" rel="noreferrer" className={`${btnPrimary} inline-flex items-center gap-1.5`}>
              <Send className="h-4 w-4" /> {t.tgOpen}
            </a>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-300">{link.url ? t.tgOrSend : t.tgSendCmd}</p>
          <code translate="no" className="block w-fit select-all rounded-xl bg-white px-3 py-2 font-mono text-lg font-bold tracking-wider text-slate-900 dark:bg-slate-900 dark:text-slate-100">
            /link {link.code}
          </code>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.tgCodeTtl}</p>
        </div>
      ) : (
        st?.configured && (
          <button type="button" disabled={busy} className={`${btnPrimary} inline-flex items-center gap-1.5`} onClick={connect}>
            <Send className="h-4 w-4" /> {t.tgConnect}
          </button>
        )
      )}
    </div>
  );
}
