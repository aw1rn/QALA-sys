import {
  Activity,
  Bell,
  Building2,
  Bus,
  Check,
  CloudSnow,
  CloudSun,
  Coins,
  Command,
  Compass,
  Film,
  Gauge,
  Globe,
  HardDrive,
  Home,
  Landmark,
  LogIn,
  LogOut,
  LayoutGrid,
  ArrowLeft,
  LocateFixed,
  MapPin,
  MapPinned,
  Mic,
  MicOff,
  Moon,
  Music,
  Navigation,
  Palette,
  Phone,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tv,
  Wallet,
  X,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { api, setApiLang, setUnauthorizedHandler, tokenStore } from './system/api';
import type { SysUser } from './system/api';
import { AuthScreen, ForcePasswordChange } from './system/AuthScreen';
import type { SysLang } from './system/i18n';
import type { SysTab } from './system/context';
import { getUiLang, setUiLang as setGlobalUiLang, useUiLang } from './i18n';
import { ToastProvider, useToast } from './system/ui';
import { FloatingMiniPlayer } from './components/FloatingMiniPlayer';
import { MorePanel, MoreSheet, MoreSidebar } from './components/QalaMore';
import type { MoreTarget } from './components/QalaMore';

// Бөлімдер «жалқау» жүктеледі: бастапқы бандл кішірейеді, модуль ашылғанда ғана жүктеледі
function named<T, K extends keyof T>(loader: () => Promise<T>, key: K): T[K] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return lazy(() => loader().then((m) => ({ default: m[key] as unknown as ComponentType<any> }))) as unknown as T[K];
}
const QalaSystemModule = named(() => import('./system/QalaSystemModule'), 'QalaSystemModule');
const QuizView = named(() => import('./system/QuizView'), 'QuizView');
// Leaflet (~150 КБ) жүктеледі тек карта көрінгенде
const AstanaMap = named(() => import('./components/AstanaMap'), 'AstanaMap');
const QalaAdminModule = named(() => import('./components/QalaAdminModule'), 'QalaAdminModule');
const QalaUsersAdmin = named(() => import('./components/QalaUsersAdmin'), 'QalaUsersAdmin');
const QalaAiModule = named(() => import('./components/QalaAiAndServices'), 'QalaAiModule');
const QalaOfflineModule = named(() => import('./components/QalaAiAndServices'), 'QalaOfflineModule');
const QalaWalletModule = named(() => import('./components/QalaAiAndServices'), 'QalaWalletModule');
const QalaCityInfoModule = named(() => import('./components/QalaCityInfoModule'), 'QalaCityInfoModule');
const QalaMapModule = named(() => import('./components/QalaMapModule'), 'QalaMapModule');
const QalaMusicModule = named(() => import('./components/QalaMusicAndSport'), 'QalaMusicModule');
const QalaSportModule = named(() => import('./components/QalaMusicAndSport'), 'QalaSportModule');
const QalaQinoModule = named(() => import('./components/QalaQinoModule'), 'QalaQinoModule');
const QalaTrafficModule = named(() => import('./components/QalaTrafficModule'), 'QalaTrafficModule');
const QalaTvModule = named(() => import('./components/QalaTvModule'), 'QalaTvModule');
const QalaUyModule = named(() => import('./components/QalaUyModule'), 'QalaUyModule');
import { QINO_URL, SPORT_URL, openExternal } from './data/externalApps';
const QalaHome = named(() => import('./components/QalaHome'), 'QalaHome');
const QalaAvtobysModule = named(() => import('./components/QalaAvtobys'), 'QalaAvtobysModule');
import {
  ASTANA_CENTER,
  ASTANA_PLACES,
  BUS_ROUTES,
  KAZAKHSTAN_TV_CHANNELS,
} from './data/astanaData';
import { useCurrentLocation } from './hooks/useCurrentLocation';
import { QalaPayPanel } from './components/QalaPayPanel';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type {
  ApartmentListing,
  CinemaMovie,
  GlassPreset,
  MediaMiniPlayerState,
  PlanItem,
  QalaProfile,
  QalaSection,
  ThemeMode,
  TvChannel,
  UiLang,
  WalletTransaction,
  WeatherData,
} from './types/qala';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

/**
 * Кіріс нүктесі: тіркелмеген қолданушы қосымша бөлімдеріне кіре алмайды —
 * алдымен кіру/тіркелу терезесі көрсетіледі.
 */
export default function App() {
  return (
    <ToastProvider>
      <AuthGate />
    </ToastProvider>
  );
}

function readLang(): SysLang {
  try {
    return window.localStorage.getItem('qala_ui_lang') === 'kk' ? 'kk' : 'ru';
  } catch {
    return 'ru';
  }
}

function AuthGate() {
  const toast = useToast();
  // Тез ашылу: соңғы қонақ сеансы есте болса, сервер оянғанша күтпей бірден көрсетеміз
  const [user, setUser] = useState<SysUser | null>(readCachedGuest);
  const [checking, setChecking] = useState(() => readCachedGuest() === null);
  useEffect(() => {
    try {
      if (user && isGuestUser(user)) localStorage.setItem(GUEST_CACHE_KEY, JSON.stringify(user));
      else if (user) localStorage.removeItem(GUEST_CACHE_KEY);
    } catch {
      // ignore
    }
  }, [user]);
  const [lang, setLangState] = useState<SysLang>(readLang);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('qala_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Қарапайым маршрутизация: /quiz — тіркелусіз ашылатын вирустық тест
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((to: string) => {
    window.history.pushState(null, '', to);
    setPath(to);
  }, []);
  const onQuizPage = path.startsWith('/quiz');

  useEffect(() => setApiLang(lang), [lang]);
  useEffect(() => {
    if (user && !onQuizPage) return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('qala_theme', theme);
    } catch {
      // ignore
    }
  }, [theme, user, onQuizPage]);

  const uiLangGlobal = useUiLang();
  const setLang = (l: SysLang | 'en') => {
    setGlobalUiLang(l);
    if (l === 'en') {
      setLangState('ru');
      return;
    }
    setLangState(l);
    try {
      window.localStorage.setItem('qala_ui_lang', l);
    } catch {
      // ignore
    }
  };

  // Кіру беті жоқ: сайт бірден ашылады. Сеанс болмаса — қонақ ретінде автоматты түрде кіреміз,
  // ал нақты аккаунтқа «Кіру» батырмасы арқылы кіруге болады.
  const [showLogin, setShowLogin] = useState(false);
  const guestPending = useRef<Promise<void> | null>(null);
  const startGuest = useCallback(() => {
    if (guestPending.current) return guestPending.current;
    guestPending.current = api<{ user: SysUser }>('/api/sys/auth/guest', { method: 'POST', auth: false })
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => {
        guestPending.current = null;
      });
    return guestPending.current;
  }, []);

  const logout = useCallback(async () => {
    await api('/api/sys/auth/logout', { method: 'POST' }).catch(() => undefined);
    tokenStore.clear();
    setUser(null);
    setChecking(true);
    await startGuest();
    setChecking(false);
  }, [startGuest]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      void startGuest();
    });
    tokenStore.clear();
    // Сеанс HttpOnly cookie-де: сервер өзі тексереді
    api<{ user: SysUser }>('/api/sys/auth/me', { auth: false })
      .then((r) => setUser(r.user))
      .catch(() => startGuest())
      .finally(() => setChecking(false));
    return () => setUnauthorizedHandler(null);
  }, [toast, startGuest]);

  if (onQuizPage)
    return (
      <Suspense fallback={<div className="qala-liquid-canvas min-h-screen" />}>
      <div data-i18n-native style={{ display: 'contents' }}>
      <QuizView
        standalone
        lang={lang}
        uiLang={uiLangGlobal}
        setLang={setLang}
        theme={theme}
        toggleTheme={() => setTheme((x) => (x === 'dark' ? 'light' : 'dark'))}
        sharedDistrict={new URLSearchParams(window.location.search).get('d')}
        onRegister={() => navigate('/')}
      />
      </div>
      </Suspense>
    );
  if (checking) return <WakeSplash />;
  if (!user || showLogin)
    return (
      <div data-i18n-native style={{ display: 'contents' }}>
      {user && showLogin && (
        <button
          type="button"
          onClick={() => setShowLogin(false)}
          className="liquid-glass fixed top-3 left-3 z-[1200] flex h-10 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-bold text-slate-800 dark:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          {lang === 'kk' ? 'Артқа' : 'Назад'}
        </button>
      )}
      <AuthScreen
        lang={lang}
        uiLang={uiLangGlobal}
        setLang={setLang}
        theme={theme}
        toggleTheme={() => setTheme((x) => (x === 'dark' ? 'light' : 'dark'))}
        onAuthed={(u) => {
          setUser(u);
          setShowLogin(false);
          setLangState(readLang());
        }}
      />
      </div>
    );
  if (user.mustChangePassword)
    return (
      <div data-i18n-native style={{ display: 'contents' }}>
        <ForcePasswordChange lang={lang} user={user} onDone={setUser} onLogout={logout} />
      </div>
    );
  return <QalaApp sysUser={user} setSysUser={setUser} onLogout={logout} onLogin={() => setShowLogin(true)} />;
}

/** Бірінші ашылу: тегін Render сервері ұйықтап тұрса 30 секундқа дейін оянады — бос экран емес, түсінікті белгі */
function WakeSplash() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 3500);
    return () => window.clearTimeout(t);
  }, []);
  const kk = getUiLang() === 'kk';
  const en = getUiLang() === 'en';
  return (
    <div className="qala-liquid-canvas flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-[22px] bg-gradient-to-b from-[#14918a] to-[#0f766e] font-display text-3xl font-extrabold text-white shadow-[0_10px_24px_rgba(15,118,110,0.35)]">
        Q
      </div>
      <p className="font-display text-lg font-extrabold text-[#2a1d10] dark:text-slate-100">QALA</p>
      <p className={`max-w-xs text-sm font-semibold text-[#6b5440] transition-opacity duration-500 dark:text-slate-400 ${slow ? 'opacity-100' : 'opacity-0'}`}>
        {kk
          ? 'Сервер оянып жатыр — бірінші ашылу 30 секундқа дейін созылуы мүмкін.'
          : en
            ? 'The server is waking up — the first start can take up to 30 seconds.'
            : 'Сервер просыпается — первый запуск может занять до 30 секунд.'}
      </p>
    </div>
  );
}

function isGuestUser(u: SysUser) {
  return u.email.endsWith('@guest.qala.kz');
}
const GUEST_CACHE_KEY = 'qala_guest_user_v1';
function readCachedGuest(): SysUser | null {
  try {
    const u = JSON.parse(localStorage.getItem(GUEST_CACHE_KEY) || 'null') as SysUser | null;
    return u && typeof u.email === 'string' && isGuestUser(u) ? u : null;
  } catch {
    return null;
  }
}

// «Умный поиск»: сұраққа ұқсас жолды Qala AI-ға жібереміз (ru / kk / en)
const QUESTION_RE =
  /^(как|где|когда|сколько|что|почему|зачем|какой|какая|какие|куда|откуда|можно|есть ли|подскажи|расскажи|қалай|қайда|қашан|неше|қанша|не\s|неге|қандай|how|where|when|what|why|which|who|is there|can i|tell me)/;
const ROUTE_RES = [
  /(?:как\s+(?:мне\s+)?(?:доехать|добраться|проехать|попасть)|маршрут|дорога)\s+(?:до|в|к|на)\s+(.+?)[?？!.]*$/i,
  /^(.+?)(?:ға|ге|қа|ке|на|не|а|е)?\s+қалай\s+(?:барамын|бару(?:ға)?|жетемін|жетуге)[?？!.]*$/i,
  /how\s+(?:do\s+i\s+|to\s+|can\s+i\s+)?(?:get|go|reach)\s+(?:to\s+)?(.+?)[?？!.]*$/i,
];
const routeTarget = (q: string) => {
  for (const re of ROUTE_RES) {
    const m = q.match(re);
    if (m && m[1] && m[1].trim().length >= 3) return m[1].trim();
  }
  return null;
};
const looksLikeQuestion = (q: string) => /[?？]\s*$/.test(q) || (q.split(/\s+/).length >= 3 && QUESTION_RE.test(q));

function QalaApp({
  sysUser,
  setSysUser,
  onLogout,
  onLogin,
}: {
  sysUser: SysUser;
  setSysUser: (u: SysUser) => void;
  onLogout: () => void;
  onLogin: () => void;
}) {
  const isGuest = isGuestUser(sysUser);
  const isOnline = useOnlineStatus();
  const {
    location: currentLocation,
    isDetecting: isGeoDetecting,
    refreshLocation,
    setManualLocation,
    toggleLiveTracking,
  } = useCurrentLocation();
  // Qala Pay төлем бетінен оралу: /?pay=<id>
  const [payReturn, setPayReturn] = useState<string | null>(() => new URLSearchParams(window.location.search).get('pay'));
  // «QALA Көңіл» (көңіл көтеру) режимі: бөлек қосымша Qino/TV/радиодан ашылады
  const MEDIA_MODE = import.meta.env.VITE_QALA_MEDIA === '1';
  // Негізгі QALA-дан (десктоп/EXE) ойын-сауықты (Qino/TV) жасыру — олар бөлек «QALA Көңіл»-де
  const NO_FUN = import.meta.env.VITE_QALA_NO_FUN === '1';
  // /?section=music — бөлек Android қосымшасы (QALA Music) бірден Музыка бөлімін ашады
  const [section, setSection] = useState<QalaSection>(() => {
    if (payReturn) return 'wallet';
    const start = new URLSearchParams(window.location.search).get('section');
    if (start === 'music' || start === 'tv') return start;
    return MEDIA_MODE ? 'qino' : 'dashboard';
  });
  const clearPayReturn = useCallback(() => {
    setPayReturn(null);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const isAdmin = sysUser.role === 'admin';
  // Негізгі бағыт — аудан мен баспана таңдау; қалғаны «Тағы» тізімінде
  const PRIMARY_SECTIONS: QalaSection[] = ['system', 'uy', 'map', 'tv'];
  const [showMoreNav, setShowMoreNav] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem('qala_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [serviceSheetOpen, setServiceSheetOpen] = useState(false);

  const [glassPreset, setGlassPreset] = useState<GlassPreset>(() => {
    try {
      const saved = window.localStorage.getItem('qala_glass_preset');
      if (saved === 'winter' || saved === 'baiterek' || saved === 'steppe' || saved === 'crystal') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'crystal';
  });
  const [showPresetMenu, setShowPresetMenu] = useState(false);

  const [uiLang, setUiLang] = useState<UiLang>(getUiLang);
  useEffect(() => setGlobalUiLang(uiLang), [uiLang]);

  const [drivingMode, setDrivingMode] = useState(false);
  const [systemTab, setSystemTab] = useState<SysTab>('home');
  // «Тағы»: компьютерде — жеке бет, телефонда — төменнен шығатын тізім
  const [isWideScreen, setIsWideScreen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setIsWideScreen(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const openMore = useCallback(() => setServiceSheetOpen((v) => !v), []);
  // Компьютер (D нұсқасы): сол жақтағы панель, жиналған күйі есте сақталады
  // Жоғарғы іздеудегі сұрақ → Qala AI
  const [aiPrompt, setAiPrompt] = useState<{ text: string; seq: number } | null>(null);
  // «Менің қалам»: басты беттен «Үйге» басқанда Qala Avtobys-қа берілетін мақсат
  const sectionAnimRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sectionAnimRef.current;
    if (!el) return;
    el.classList.remove('qala-section-in');
    void el.offsetWidth; // анимацияны қайта бастау
    el.classList.add('qala-section-in');
  }, [section]);
  const [busDest, setBusDest] = useState<{ place: { name: string; address: string; lat: number; lng: number } | null; seq: number } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('qala_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((v) => {
      try {
        window.localStorage.setItem('qala_sidebar_collapsed', v ? '0' : '1');
      } catch {
        // ignore
      }
      return !v;
    });
  }, []);
  const goMore = useCallback((t: MoreTarget) => {
    if (t.href) {
      openExternal(t.href);
      return;
    }
    if (t.section === 'system') setSystemTab(t.sysTab ?? 'home');
    setSection(t.section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const [showWidgetCustomizer, setShowWidgetCustomizer] = useState(false);
  const [dashWidgets, setDashWidgets] = useState<{
    map: boolean;
    weather_taxi_food: boolean;
    services: boolean;
    summary: boolean;
    market_delivery_tv: boolean;
  }>(() => {
    const defaults = {
      map: true,
      weather_taxi_food: true,
      services: true,
      summary: true,
      market_delivery_tv: true,
    };
    try {
      const raw = window.localStorage.getItem('qala_dash_widgets_v1');
      if (raw) return { ...defaults, ...(JSON.parse(raw) as Partial<typeof defaults>) };
    } catch {
      // ignore
    }
    return defaults;
  });

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchListening, setSearchListening] = useState(false);
  const searchRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');

  const searchVoiceSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  // Core App State backed by SQLite & Live APIs
  const [profile, setProfile] = useState<QalaProfile>({
    name: 'Амир',
    city: 'Астана',
    address: 'Нұржол желек жолы, 14',
    phone: '+7 (701) 555-01-42',
    email: 'amir@qala.kz',
    avatarInitial: 'А',
  });
  // Ауа райы: жалған әдепкі мән жоқ — сервер жауап бергенше «—»
  const [weather, setWeather] = useState<WeatherData>({
    temperature: null,
    apparentTemperature: null,
    windSpeed: null,
    weatherCode: null,
    description: '…',
    updatedAt: null,
    isLive: false,
  });
  const tempLabel = (v: number | null) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}`);
  const [apartments, setApartments] = useState<ApartmentListing[]>([]);
  const [walletTx, setWalletTx] = useState<WalletTransaction[]>([]);
  const [walletTotal, setWalletTotal] = useState(0);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [favoriteMovies, setFavoriteMovies] = useState<CinemaMovie[]>([]);
  const [selectedTvChannel, setSelectedTvChannel] = useState<TvChannel | null>(null);

  // Persistent background playback & FloatingMiniPlayer
  const [tvMounted, setTvMounted] = useState(false);
  const [isTvFullscreen, setIsTvFullscreen] = useState(false);
  const [musicMounted, setMusicMounted] = useState(false);
  const [miniPlayerMedia, setMiniPlayerMedia] = useState<MediaMiniPlayerState | null>(null);
  const [mediaCommand, setMediaCommand] = useState<{
    target: 'tv' | 'radio';
    action: 'toggle' | 'stop';
    seq: number;
  } | null>(null);
  const cmdSeqRef = useRef(0);
  const activeKindRef = useRef<'tv' | 'radio' | null>(null);

  // Map navigation handoff state
  const [mapDestination, setMapDestination] = useState<{
    name: string;
    address: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [mapRouteCoords, setMapRouteCoords] = useState<Array<[number, number]>>([]);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Esc — ашық терезелерді жабу
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLocateMe = useCallback(async () => {
    const next = await refreshLocation();
    notify(
      next.source === 'gps'
        ? `GPS обновлён: ${next.address}`
        : `Геолокация: ${next.address}`
    );
  }, [notify, refreshLocation]);

  const launchQuickRoute = useCallback(
    (target: 'home' | 'work') => {
      if (target === 'home') {
        setMapDestination({
          name: 'Дом',
          address: profile.address || 'Нұржол желек жолы, 14',
          lat: 51.1282,
          lng: 71.4304,
        });
      } else {
        setMapDestination({
          name: 'Работа · Центр Астаны',
          address: 'ул. Достык, 18',
          lat: 51.1264,
          lng: 71.4342,
        });
      }
      setMapRouteCoords([]);
      setSection('map');
    },
    [profile.address]
  );

  // Apply & persist Theme, Glass Preset, Language, and Dashboard Widgets
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('qala_theme', theme);
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#070b14' : '#dcebfa');
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem('qala_glass_preset', glassPreset);
    } catch {
      // ignore
    }
  }, [glassPreset]);

  useEffect(() => {
    try {
      window.localStorage.setItem('qala_ui_lang', uiLang);
    } catch {
      // ignore
    }
  }, [uiLang]);

  useEffect(() => {
    try {
      window.localStorage.setItem('qala_dash_widgets_v1', JSON.stringify(dashWidgets));
    } catch {
      // ignore
    }
  }, [dashWidgets]);

  const toggleTheme = async () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: next }),
      });
    } catch {
      // local fallback already persisted
    }
  };

  // Latch mounted state for TV / Music once opened so FloatingMiniPlayer continues smoothly
  useEffect(() => {
    if (section === 'tv' || selectedTvChannel) {
      setTvMounted(true);
    }
    if (section === 'music') {
      setMusicMounted(true);
    }
  }, [section, selectedTvChannel]);

  const refreshProfile = useCallback(async () => {
    const r = await fetch('/api/profile');
    if (r.ok) {
      const d = (await r.json()) as { profile: QalaProfile };
      setProfile(d.profile);
    }
  }, []);

  // Біріккен профиль: Qala Жүйе профилі өзгерсе, жоғарғы панель мен аватар да жаңарады
  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile, sysUser.fullName, sysUser.phone, sysUser.district]);

  const refreshApartments = useCallback(async () => {
    const r = await fetch('/api/apartments');
    if (r.ok) {
      const d = (await r.json()) as { apartments: ApartmentListing[] };
      setApartments(d.apartments || []);
    }
  }, []);

  const refreshWalletAndPlans = useCallback(async () => {
    const [wRes, pRes] = await Promise.all([fetch('/api/wallet'), fetch('/api/plans')]);
    if (wRes.ok) {
      const w = (await wRes.json()) as {
        transactions: WalletTransaction[];
        total: number;
      };
      setWalletTx(w.transactions || []);
      setWalletTotal(w.total || 0);
    }
    if (pRes.ok) {
      const p = (await pRes.json()) as { plans: PlanItem[] };
      setPlans(p.plans || []);
    }
  }, []);

  const refreshFavorites = useCallback(async () => {
    const r = await fetch('/api/favorites');
    if (r.ok) {
      const d = (await r.json()) as { favorites: CinemaMovie[] };
      setFavoriteMovies(d.favorites || []);
    }
  }, []);

  // Мобильді оңтайландыру: іске қосылғанда тек қажетті деректер (ауа райы, баптаулар).
  // Пәтерлер, маркет, жеткізу, әмиян, таңдаулылар — «Аудан таңдау» бетінен шыққанда
  // немесе браузер бос кезде (4 с кейін) жүктеледі.
  const heavyDataLoaded = useRef(false);
  useEffect(() => {
    if (heavyDataLoaded.current) return;
    const load = () => {
      if (heavyDataLoaded.current) return;
      heavyDataLoaded.current = true;
      void Promise.all([refreshApartments(), refreshWalletAndPlans(), refreshFavorites()]);
    };
    if (section !== 'system') {
      load();
      return;
    }
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const id = window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(load, { timeout: 3000 }) : load()), 4000);
    return () => window.clearTimeout(id);
  }, [section, refreshApartments, refreshFavorites, refreshWalletAndPlans]);

  useEffect(() => {
    Promise.all([
      fetch('/api/weather')
        .then((r) => (r.ok ? r.json() : null))
        .then((w: WeatherData | null) => {
          if (w) setWeather(w);
        })
        .catch(() => {}),
      fetch('/api/settings')
        .then((r) => (r.ok ? r.json() : null))
        .then((s: { theme?: ThemeMode } | null) => {
          if (s?.theme === 'dark' || s?.theme === 'light') {
            setTheme(s.theme);
          }
        })
        .catch(() => {}),
    ]);
  }, []);

  const greetingLabel = useMemo(() => {
    const h = new Date().getHours();
    if (uiLang === 'kk') {
      if (h >= 5 && h < 12) return 'Қайырлы таң';
      if (h >= 12 && h < 18) return 'Қайырлы күн';
      return 'Қайырлы кеш';
    }
    if (uiLang === 'en') {
      if (h >= 5 && h < 12) return 'Good morning';
      if (h >= 12 && h < 18) return 'Good afternoon';
      return 'Good evening';
    }
    if (h >= 5 && h < 12) return 'Доброе утро';
    if (h >= 12 && h < 18) return 'Добрый день';
    return 'Добрый вечер';
  }, [uiLang]);

  const formattedDate = useMemo(() => {
    const d = new Date();
    if (uiLang === 'kk') {
      // Браузерлердің kk-KZ форматтауы тұрақсыз — қолмен құрамыз
      const days = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
      const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
      return `${d.getDate()} ${months[d.getMonth()]}, ${days[d.getDay()]}`;
    }
    return d.toLocaleDateString(uiLang === 'en' ? 'en-US' : 'ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  }, [uiLang]);

  const t = useMemo(() => {
    if (uiLang === 'kk') {
      return {
        searchPlaceholder: 'Іздеу: автобус, аялдама, кептеліс, ТВ…',
        servicesTitle: 'Қызметтер',
        askAi: 'Qala AI сұрау',
        homeTaxi: 'Үйге маршрут',
        workTaxi: 'Жұмысқа',
        driveMode: 'Рөлде',
        widgets: 'Виджеттер',
        myLoc: 'Менің орным',
        openMap: 'Картаны ашу',
        allServices: 'Тағы',
        cityTab: 'Қала',
        mapTab: 'Карта',
        homeLabel: 'Басты',
      };
    }
    if (uiLang === 'en') {
      return {
        searchPlaceholder: 'Search: bus, stop, traffic, TV…',
        servicesTitle: 'Services',
        askAi: 'Ask Qala AI',
        homeTaxi: 'Route Home',
        workTaxi: 'To Work',
        driveMode: 'Drive HUD',
        widgets: 'Widgets',
        myLoc: 'My location',
        openMap: 'Open Map',
        allServices: 'More',
        cityTab: 'City',
        mapTab: 'Map',
        homeLabel: 'Home',
      };
    }
    return {
      searchPlaceholder: 'Поиск: автобус, остановка, пробки, ТВ…',
      servicesTitle: 'Сервисы',
      askAi: 'Спросить Qala AI',
      homeTaxi: 'Маршрут домой',
      workTaxi: 'На работу',
      driveMode: 'За рулём',
      widgets: 'Виджеты',
      myLoc: 'Моё местоположение',
      openMap: 'Открыть карту',
      allServices: 'Ещё',
      cityTab: 'Город',
      mapTab: 'Карта',
      homeLabel: 'Главная',
    };
  }, [uiLang]);

  const addWalletTransaction = async (
    title: string,
    category: WalletTransaction['category'],
    amount: number
  ) => {
    await fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, category, amount }),
    });
    await refreshWalletAndPlans();
  };

  const runGlobalSearch = useCallback(
    (rawQuery: string) => {
      const q = rawQuery.trim().toLowerCase();
      if (!q) {
        setSection('map');
        return;
      }
      // Сұрақ түрінде жазылса («как доехать до Хан Шатыр?») — Qala AI жауап береді
      // «как доехать до Хан Шатыр» — сразу маршрут в Qala Avtobys
      const target = routeTarget(rawQuery.trim());
      if (target) {
        type GeoHit = { name: string; address: string; lat: number; lng: number };
        const geo = (term: string) =>
          fetch(`/api/geo/search?q=${encodeURIComponent(term)}`, { credentials: 'same-origin' })
            .then((r) => (r.ok ? r.json() : null))
            .then((data: { results?: GeoHit[] } | null) => data?.results?.[0] ?? null);
        // «до Байтерека» → пробуем и без падежного окончания
        const stem = target.replace(/[аеуыиюя]$/i, '');
        void geo(target)
          .then((hit) => hit ?? (stem !== target && stem.length >= 3 ? geo(stem) : null))
          .then((place) => {
            if (place) {
              setBusDest({ place, seq: Date.now() });
              setSection('bus');
            } else {
              setAiPrompt({ text: rawQuery.trim(), seq: Date.now() });
              setSection('ai');
            }
          })
          .catch(() => {
            setAiPrompt({ text: rawQuery.trim(), seq: Date.now() });
            setSection('ai');
          });
        return;
      }
      if (looksLikeQuestion(q)) {
        setAiPrompt({ text: rawQuery.trim(), seq: Date.now() });
        setSection('ai');
        return;
      }
      if (q.includes('автобус') || q.includes('bus') || q.includes('останов') || q.includes('аялдама') || q.includes('доехать')) {
        setSection('bus');
      } else if (q.includes('маршрут') || q.includes('route')) {
        setSection('map');
      } else if (q.includes('avtobys')) {
        setSection('bus');
      } else if (
        q.includes('парков') ||
        q.includes('светофор') ||
        q.includes('карта') ||
        q.includes('знак')
      ) {
        setSection('map');
      } else if (
        q.includes('пробк') ||
        q.includes('погод') ||
        q.includes('сергек') ||
        q.includes('камер')
      ) {
        setSection('traffic');
      } else if (
        q.includes('валют') ||
        q.includes('курс') ||
        q.includes('доллар') ||
        q.includes('egov') ||
        q.includes('егоу') ||
        q.includes('напомин') ||
        q.includes('инфо')
      ) {
        setSection('info');
      } else if (q.includes('админ') || q.includes('m3u') || q.includes('pin')) {
        setSection('admin');
      } else if (q.includes('тв') || q.includes('канал') || q.includes('tv')) {
        setSection('tv');
      } else if (q.includes('кино') || q.includes('фильм') || q.includes('qino')) {
        openExternal(QINO_URL);
      } else if (
        q.includes('музык') ||
        q.includes('радио') ||
        q.includes('love radio') ||
        q.includes('лав радио')
      ) {
        setSection('music');
      } else if (q.includes('спорт') || q.includes('бег')) {
        setSection('sport');
      } else if (q.includes('ai') || q.includes('ассистент')) {
        setSection('ai');
      } else {
        const matched = ASTANA_PLACES.find((p) => p.name.toLowerCase().includes(q));
        if (matched) {
          setMapDestination({
            name: matched.name,
            address: matched.address,
            lat: matched.lat,
            lng: matched.lng,
          });
        }
        setSection('map');
      }
    },
    []
  );

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runGlobalSearch(globalSearch);
  };

  const toggleSearchVoice = () => {
    if (!searchVoiceSupported) {
      notify('Голосовой поиск поддерживается в Chrome, Edge и Safari');
      return;
    }
    if (searchListening) {
      searchRecRef.current?.stop();
      setSearchListening(false);
      return;
    }
    const Ctor = ((window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as
      | (new () => SpeechRecognitionInstance)
      | undefined;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = 'ru-RU';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setGlobalSearch(spoken);
        runGlobalSearch(spoken);
      }
      setSearchListening(false);
    };
    rec.onerror = () => setSearchListening(false);
    rec.onend = () => setSearchListening(false);
    searchRecRef.current = rec;
    setSearchListening(true);
    rec.start();
  };

  // Media Callbacks for FloatingMiniPlayer
  const handleTvMediaChange = useCallback(
    (st: { id: string; title: string; subtitle: string; isPlaying: boolean; accentColor: string }) => {
      if (st.isPlaying && activeKindRef.current === 'radio') {
        cmdSeqRef.current += 1;
        setMediaCommand({ target: 'radio', action: 'stop', seq: cmdSeqRef.current });
      }
      activeKindRef.current = 'tv';
      setMiniPlayerMedia({ kind: 'tv', ...st });
    },
    []
  );

  const handleRadioMediaChange = useCallback(
    (st: { id: string; title: string; subtitle: string; isPlaying: boolean } | null) => {
      if (!st) return;
      if (st.isPlaying && activeKindRef.current === 'tv') {
        cmdSeqRef.current += 1;
        setMediaCommand({ target: 'tv', action: 'stop', seq: cmdSeqRef.current });
      }
      activeKindRef.current = 'radio';
      setMiniPlayerMedia({ kind: 'radio', accentColor: '#4F46E5', ...st });
    },
    []
  );

  // Сервис плиткалары (Qala Жүйе өтініштері, пробки, инфо…)
  const serviceTiles: Array<{
    id: QalaSection;
    label: string;
    icon: typeof Home;
    tint: string;
  }> = [
    { id: 'bus', label: 'Avtobys', icon: Bus, tint: 'text-teal-700' },
    { id: 'traffic', label: 'Пробки', icon: CloudSun, tint: 'text-rose-600' },
    { id: 'info', label: 'eGov · FX', icon: Coins, tint: 'text-emerald-600' },
    { id: 'music', label: 'Музыка', icon: Music, tint: 'text-sky-600' },
    { id: 'sport', label: 'Спорт', icon: Activity, tint: 'text-emerald-600' },
  ];

  // Desktop left vertical dock items
  const desktopRailItems: Array<{
    id: QalaSection;
    label: string;
    icon: typeof Home;
  }> = useMemo(
    () => [
      { id: 'dashboard', label: uiLang === 'kk' ? 'Қала бүгін' : uiLang === 'en' ? 'City today' : 'Город сегодня', icon: Home },
      { id: 'bus', label: 'Qala Avtobys', icon: Bus },
      { id: 'map', label: t.mapTab, icon: Compass },
      { id: 'traffic', label: uiLang === 'en' ? 'Traffic · 7d' : uiLang === 'kk' ? 'Кептеліс · 7к' : 'Пробки · 7д', icon: CloudSun },
      { id: 'info', label: uiLang === 'kk' ? 'Валюта · eGov' : 'Валюты · eGov', icon: Coins },
      ...(isAdmin ? [{ id: 'admin' as QalaSection, label: NO_FUN ? (uiLang === 'kk' ? 'Әкімші' : 'Админ') : (uiLang === 'kk' ? 'ТВ әкімшісі' : 'ТВ-админка'), icon: ShieldCheck }] : []),
      { id: 'ai', label: 'Qala AI', icon: Sparkles },
      { id: 'wallet', label: uiLang === 'kk' ? 'Әмиян' : 'Кошелёк', icon: Wallet },
      { id: 'offline', label: uiLang === 'kk' ? 'Офлайн' : 'Офлайн', icon: HardDrive },
    ],
    [t.homeLabel, t.mapTab, uiLang, isAdmin]
  );

  const activePlansCount = plans.filter((p) => !p.completed).length;
  const isMobilePreview = viewMode === 'mobile';

  const frostAdvisoryLabel = useMemo(() => {
    const t = weather.temperature;
    if (t == null) return 'Нет данных о погоде';
    if (t <= -35) return 'Актировка: 0–11 кл. онлайн';
    if (t <= -30) return 'Мороз: 0–9 кл. дистанционно';
    if (t <= -25) return 'Мороз: 0–4 кл. на дистант';
    if ((weather.windSpeed ?? 0) >= 12) return `Штормовой ветер ${weather.windSpeed} м/с`;
    return `Дорога и школы в штатном режиме`;
  }, [weather.temperature, weather.windSpeed]);

  const commandResults = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    const entries: Array<{
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      run: () => void;
    }> = [
      {
        id: 'cmd-gps',
        title: 'Определить мою геопозицию (GPS)',
        subtitle: currentLocation.address,
        badge: 'GPS',
        run: () => void handleLocateMe(),
      },
      {
        id: 'cmd-qino',
        title: 'Qala Qino ↗',
        subtitle: 'Афиша кино · отдельный сайт',
        badge: 'Сайт',
        run: () => openExternal(QINO_URL),
      },
      {
        id: 'cmd-sport',
        title: 'QalaSport ↗',
        subtitle: 'Спорт · отдельный сайт',
        badge: 'Сайт',
        run: () => openExternal(SPORT_URL),
      },
      {
        id: 'cmd-pdd',
        title: 'Калькулятор штрафов ПДД РК (МРП) и ЖКХ',
        subtitle: 'Qala Инфо · КоАП РК 50% и тарифы Астаны',
        badge: 'Инфо',
        run: () => setSection('info'),
      },
      ...desktopRailItems.map((item) => ({
        id: `sec-${item.id}`,
        title: item.label,
        subtitle: 'Раздел QALA',
        badge: 'Сервис',
        run: () => setSection(item.id),
      })),
      ...ASTANA_PLACES.slice(0, 12).map((pl) => ({
        id: `pl-${pl.id}`,
        title: pl.name,
        subtitle: pl.address,
        badge: 'Место',
        run: () => {
          setMapDestination({ name: pl.name, address: pl.address, lat: pl.lat, lng: pl.lng });
          setSection('map');
        },
      })),
      ...KAZAKHSTAN_TV_CHANNELS.map((ch) => ({
        id: `tv-${ch.id}`,
        title: `ТВ: ${ch.name}`,
        subtitle: ch.currentShow,
        badge: 'Qala TV',
        run: () => {
          setSelectedTvChannel(ch);
          setSection('tv');
        },
      })),
    ];

    if (!q) return entries.slice(0, 12);
    return entries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q) ||
          e.badge.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [commandQuery, currentLocation.address, desktopRailItems, handleLocateMe, launchQuickRoute, profile.address]);

  const showSidebar = isWideScreen && !isMobilePreview && !isTvFullscreen;

  return (
    <div
      className={`qala-liquid-canvas min-h-screen transition-[padding,background-color,color] duration-300 ${
        glassPreset !== 'crystal' ? `preset-${glassPreset}` : ''
      } ${showSidebar ? (sidebarCollapsed ? 'pl-[88px]' : 'pl-[276px]') : ''}`}
    >
      {showSidebar && (
        <MoreSidebar
          activeSection={section}
          sysTab={systemTab}
          onSelect={goMore}
          isAdmin={isAdmin}
          lang={uiLang}
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
          onSearch={() => setCommandOpen(true)}
          userName={sysUser.fullName}
          userInitial={profile.avatarInitial}
          onProfile={() => {
            setSystemTab('profile');
            setSection('system');
          }}
        />
      )}
      {/* OUTER SHELL: Desktop uses Left Liquid Glass Rail + Full 1520px Canvas */}
      <div
        className={`qala-safe-top mx-auto flex gap-4 px-3 py-3 sm:px-5 sm:py-5 ${
          isMobilePreview
            ? miniPlayerMedia
              ? 'max-w-[430px] pb-36'
              : 'max-w-[430px] pb-24'
            : miniPlayerMedia
              ? 'max-w-[1320px] pb-36'
              : 'max-w-[1320px] pb-28'
        }`}
      >

        {/* RIGHT MAIN WORKSPACE */}
        <div className="min-w-0 flex-1 space-y-4 sm:space-y-5">
          {/* TOP LIQUID GLASS BAR */}
          <header className="liquid-glass sticky top-2.5 md:top-5 z-40 rounded-2xl sm:rounded-3xl px-3.5 py-2 sm:px-6 sm:py-3">
            <div className="flex items-center justify-between gap-2.5 sm:gap-4">
              {/* Mobile/Compact Brand + Greeting */}
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSection('dashboard')}
                  className={`flex items-center gap-2 shrink-0 ${showSidebar ? 'hidden' : ''}`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#334155] font-display text-base font-extrabold text-white">
                    Q
                  </span>
                  <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                    QALA
                  </span>
                </button>

                <div className="hidden sm:block truncate text-xs text-slate-700 dark:text-slate-300">
                  <span className="capitalize font-semibold text-slate-900 dark:text-slate-100">{formattedDate}</span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{profile.city}</span>
                </div>
              </div>

              {/* Search Box + Voice Input */}
              {!isMobilePreview && (
                <form
                  onSubmit={handleGlobalSearchSubmit}
                  className="hidden sm:flex flex-1 max-w-md items-center relative"
                >
                  <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-500 dark:text-slate-400" />
                  <input
                    type="search"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full rounded-xl border border-white/80 bg-white/60 py-2 pr-10 pl-10 text-xs font-medium text-slate-900 placeholder-slate-500 transition-colors focus:bg-white/90 focus:outline-none dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder-slate-400"
                  />
                  <button
                    type="button"
                    onClick={toggleSearchVoice}
                    title={searchListening ? 'Остановить запись' : 'Голосовой поиск'}
                    aria-label="Голосовой поиск"
                    className={`absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                      searchListening
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'text-slate-500 hover:bg-white/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white'
                    }`}
                  >
                    {searchListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  </button>
                </form>
              )}

              {/* Theme Switcher + Command Palette + GPS + Install App + Desktop/Mobile + Notifications + Profile */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={isGeoDetecting}
                  title={`Текущая геопозиция (${currentLocation.source.toUpperCase()}): ${currentLocation.address}`}
                  className="hidden lg:flex max-w-[190px] items-center gap-1.5 rounded-xl bg-white/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-slate-200"
                >
                  <LocateFixed
                    className={`h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400 ${
                      isGeoDetecting ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="truncate">{currentLocation.address}</span>
                </button>


                {/* UI Language Toggle (RU / KK / EN) */}
                <button
                  type="button"
                  onClick={() => {
                    const order: UiLang[] = ['ru', 'kk', 'en'];
                    const next = order[(order.indexOf(uiLang) + 1) % order.length];
                    setUiLang(next);
                  }}
                  title="Язык интерфейса: RU / ҚАЗ / EN"
                  aria-label="Переключить язык интерфейса"
                  className="flex h-9 items-center gap-1 rounded-xl bg-white/65 px-2 text-[11px] font-bold text-slate-800 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-slate-200"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{uiLang === 'kk' ? 'ҚАЗ' : uiLang.toUpperCase()}</span>
                </button>

                {/* Liquid Glass Surface Preset Picker */}
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setShowPresetMenu((v) => !v)}
                    title="Пресет Liquid Glass поверхности"
                    aria-label="Выбрать стиль Liquid Glass"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/65 text-slate-800 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-slate-200"
                  >
                    <Palette className="h-4 w-4" />
                  </button>
                  {showPresetMenu && (
                    <div className="liquid-glass absolute top-11 right-0 z-50 w-52 rounded-2xl p-2.5 shadow-2xl space-y-1 text-xs">
                      <div className="px-2 py-1 font-display font-bold text-slate-900 dark:text-slate-100">
                        Стиль Liquid Glass
                      </div>
                      {(
                        [
                          { id: 'crystal', label: 'Кристалл (Стандарт)', dot: 'bg-sky-400' },
                          { id: 'winter', label: 'Зимняя Астана', dot: 'bg-cyan-300' },
                          { id: 'baiterek', label: 'Ночной Байтерек', dot: 'bg-amber-400' },
                          { id: 'steppe', label: 'Степной рассвет', dot: 'bg-emerald-400' },
                        ] as const
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setGlassPreset(p.id);
                            setShowPresetMenu(false);
                            notify(`Тема стекла: ${p.label}`);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left font-semibold transition-colors ${
                            glassPreset === p.id
                              ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-slate-950'
                              : 'text-slate-700 hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/10'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`h-2.5 w-2.5 rounded-full ${p.dot}`} />
                            {p.label}
                          </span>
                          {glassPreset === p.id && <Check className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Light Liquid Glass / Dark Glass Switcher */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={theme === 'dark' ? 'Включить Светлый Liquid Glass' : 'Включить Тёмный Glass'}
                  aria-label="Переключить тему оформления"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/65 text-slate-800 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-amber-300 dark:hover:bg-slate-800"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotifications((v) => !v)}
                  aria-label="Уведомления"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/65 text-slate-800 hover:bg-white dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Bell className="h-4 w-4" />
                  {(activePlansCount > 0 || walletTx.length > 0) && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
                  )}
                </button>

                {isGuest ? (
                  <button
                    type="button"
                    onClick={onLogin}
                    title={uiLang === 'kk' ? 'Аккаунтқа кіру' : uiLang === 'en' ? 'Sign in' : 'Войти в аккаунт'}
                    aria-label={uiLang === 'kk' ? 'Кіру' : uiLang === 'en' ? 'Sign in' : 'Войти'}
                    className="flex h-9 items-center gap-1.5 rounded-xl bg-white/65 px-2.5 text-[12px] font-bold text-teal-800 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-teal-300"
                  >
                    <LogIn className="h-4 w-4" />
                    <span className="hidden sm:inline">{uiLang === 'kk' ? 'Кіру' : uiLang === 'en' ? 'Sign in' : 'Войти'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(uiLang === 'kk' ? 'Жүйеден шығасыз ба?' : 'Выйти из системы?')) onLogout();
                    }}
                    title={uiLang === 'kk' ? 'Шығу' : 'Выйти'}
                    aria-label={uiLang === 'kk' ? 'Шығу' : 'Выйти'}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/65 text-rose-600 hover:bg-white transition-colors dark:bg-slate-800/80 dark:text-rose-400"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSystemTab('profile');
                    setSection('system');
                  }}
                  aria-label="Профиль"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#334155] font-display text-sm font-extrabold text-white shadow-sm"
                >
                  {profile.avatarInitial}
                </button>

                {showNotifications && (
                  <div className="liquid-glass absolute top-12 right-0 z-50 w-72 rounded-2xl p-4 space-y-2.5 text-xs shadow-2xl">
                    <div className="flex items-center justify-between font-display font-bold text-slate-900 dark:text-slate-100">
                      <span>События Qala</span>
                      <button
                        type="button"
                        onClick={() => setShowNotifications(false)}
                        className="text-slate-500 hover:text-slate-900 dark:text-slate-400"
                      >
                        Закрыть
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto">
                      {plans.slice(0, 3).map((p) => (
                        <div key={p.id} className="rounded-xl bg-white/75 p-2.5 dark:bg-slate-900/75">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{p.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.dateLabel}</div>
                        </div>
                      ))}
                      {walletTx.slice(0, 3).map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl bg-white/75 p-2.5 flex justify-between dark:bg-slate-900/75"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {t.title}
                          </span>
                          <span className="font-mono font-bold text-slate-900 shrink-0 ml-2 dark:text-slate-100">
                            -{t.amount.toLocaleString('ru-RU')} ₸
                          </span>
                        </div>
                      ))}
                      {plans.length === 0 && walletTx.length === 0 && (
                        <div className="py-3 text-center text-slate-500 dark:text-slate-400">
                          Пока новых уведомлений нет
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {isMobilePreview && (
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  className="flex items-center gap-1.5 min-w-0 text-left hover:text-slate-900 dark:hover:text-white"
                >
                  <LocateFixed
                    className={`h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400 ${
                      isGeoDetecting ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="truncate">{currentLocation.address}</span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleSearchVoice}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                      searchListening
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/70 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    Голос
                  </button>
                </div>
              </div>
            )}
          </header>

          {/* ACTIVE SUB-MODULES — бөлім ауысқанда жайлап шығады (қайта монтаждамай) */}
          <div ref={sectionAnimRef} className="qala-section-in">
          <Suspense
            fallback={
              <div className="liquid-glass flex h-40 items-center justify-center rounded-3xl text-sm text-slate-500 dark:text-slate-400">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-500 border-t-transparent" />
              </div>
            }
          >
          {section === 'dashboard' && (
            <QalaHome
              lang={uiLang === 'kk' ? 'kk' : uiLang === 'en' ? 'en' : 'ru'}
              currentLocation={currentLocation}
              hideFun={NO_FUN}
              hideServices={showSidebar}
              onOpen={(s) => {
                setSection(s);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onPlanTo={(p) => {
                setBusDest({ place: p, seq: Date.now() });
                setSection('bus');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onPickOnMap={() => {
                setBusDest({ place: null, seq: Date.now() });
                setSection('bus');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onShowStop={(st) => {
                setMapDestination({ name: `Остановка «${st.name}»`, address: 'Астана', lat: st.lat, lng: st.lng });
                setMapRouteCoords([]);
                setSection('map');
              }}
            />
          )}

          {section === 'bus' && (
            <QalaAvtobysModule
              lang={uiLang === 'kk' ? 'kk' : uiLang === 'en' ? 'en' : 'ru'}
              currentLocation={currentLocation}
              isDetectingLocation={isGeoDetecting}
              onRefreshLocation={refreshLocation}
              initialDest={busDest}
              onOpenOnMap={(name, address, lat, lng) => {
                setMapDestination({ name, address, lat, lng });
                setMapRouteCoords([]);
                setSection('map');
              }}
            />
          )}

          {section === 'map' && (
            <QalaMapModule
              key={section}
              initialMode="map"
              initialDestination={mapDestination}
              initialRouteCoords={mapRouteCoords}
              apartments={apartments}
              currentLocation={currentLocation}
              isDetectingLocation={isGeoDetecting}
              onRefreshLocation={refreshLocation}
              onSetManualLocation={setManualLocation}
              onToggleLiveTracking={toggleLiveTracking}
              onWalletChange={refreshWalletAndPlans}
              onBookTaxi={(title, amount) => addWalletTransaction(title, 'Такси', amount)}
              onNotify={notify}
            />
          )}

          {section === 'system' && (
            <div data-i18n-native style={{ display: 'contents' }}>
            <QalaSystemModule
              user={sysUser}
              setUser={setSysUser}
              lang={uiLang === 'kk' ? 'kk' : 'ru'}
              onLogout={onLogout}
              onClose={() => setSection('dashboard')}
              onOpenSection={(s) => setSection(s)}
              initialTab={systemTab}
              profileOnly
            />
            </div>
          )}

          {section === 'traffic' && <QalaTrafficModule />}

          {section === 'info' && (
            <QalaCityInfoModule
              currentLocation={currentLocation}
              onOpenRoute={(name, address, lat, lng) => {
                setMapDestination({ name, address, lat, lng });
                setMapRouteCoords([]);
                setSection('map');
              }}
              onNotify={notify}
              onLogExpense={async (title, category, amount) => {
                await addWalletTransaction(title, category, amount);
                notify(`Записано в Wallet: ${title} (-${amount.toLocaleString('ru-RU')} ₸)`);
              }}
            />
          )}

          {section === 'uy' && (
            <QalaUyModule
              apartments={apartments}
              onRefresh={refreshApartments}
              onBuildRouteTo={(name, address, lat, lng) => {
                setMapDestination({ name, address, lat, lng });
                setMapRouteCoords([]);
                setSection('map');
              }}
              onNotify={notify}
            />
          )}

          {/* Persistent Mounted TV Module for FloatingMiniPlayer Background Stream */}
          {tvMounted && (
            <div className={section === 'tv' ? 'block' : 'hidden'}>
              <QalaTvModule
                initialChannel={selectedTvChannel}
                isVisible={section === 'tv'}
                onOpenAdmin={isAdmin ? () => setSection('admin') : undefined}
                onNotify={notify}
                onFullscreenChange={setIsTvFullscreen}
                onMediaChange={handleTvMediaChange}
                externalCommand={
                  mediaCommand && mediaCommand.target === 'tv'
                    ? { target: 'tv' as const, action: mediaCommand.action, seq: mediaCommand.seq }
                    : null
                }
              />
            </div>
          )}

          {section === 'admin' && isAdmin && !NO_FUN && (
            <QalaAdminModule
              onPlayChannel={(ch) => {
                setSelectedTvChannel(ch);
                setSection('tv');
              }}
              onNotify={notify}
            />
          )}
          {section === 'admin' && isAdmin && NO_FUN && <QalaUsersAdmin lang={uiLang} onNotify={notify} />}

          {section === 'qino' && (
            <QalaQinoModule
              favoriteMovies={favoriteMovies}
              onOpenOnMap={(name, address, lat, lng) => {
                setMapDestination({ name, address, lat, lng });
                setMapRouteCoords([]);
                setSection('map');
              }}
              onToggleFavorite={async (movie) => {
                const exists = favoriteMovies.some((f) => f.id === movie.id);
                if (exists) {
                  await fetch(`/api/favorites/${encodeURIComponent(movie.id)}`, {
                    method: 'DELETE',
                  });
                  notify(`«${movie.title}» удалён из избранного`);
                } else {
                  await fetch('/api/favorites', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(movie),
                  });
                  notify(`«${movie.title}» сохранён в избранное`);
                }
                await refreshFavorites();
              }}
              onBuyTicket={async (movie, time, details) => {
                const price = details?.totalPrice ?? movie.ticketPrice ?? 2200;
                const seatsSuffix = details?.seatsLabel ? ` · места ${details.seatsLabel}` : '';
                const hallLabel = details?.cinemaHall || movie.cinemaHall || 'Астана';
                await addWalletTransaction(
                  `Билет: ${movie.title} (${time}${seatsSuffix})`,
                  'Кино',
                  price
                );
                await fetch('/api/plans', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    title: `Кино «${movie.title}» · ${hallLabel}${seatsSuffix}`,
                    dateLabel: `Сегодня в ${time}`,
                  }),
                });
                await refreshWalletAndPlans();
                notify(
                  details?.seatsLabel
                    ? `Билеты (${details.seatsLabel}) на ${time} оформлены`
                    : `Билет на ${time} оформлен и добавлен в Планы`
                );
              }}
            />
          )}

          {section === 'ai' && (
            <QalaAiModule
              initialPrompt={aiPrompt}
              onNavigateSection={setSection}
              onPlayTvByName={(q) => {
                const ch = KAZAKHSTAN_TV_CHANNELS.find((c) =>
                  c.name.toLowerCase().includes(q.toLowerCase())
                );
                if (ch) setSelectedTvChannel(ch);
                setSection('tv');
              }}
              onBuildRouteToPlace={(q) => {
                const pl = ASTANA_PLACES.find((p) =>
                  p.name.toLowerCase().includes(q.toLowerCase())
                );
                if (pl) {
                  setMapDestination({
                    name: pl.name,
                    address: pl.address,
                    lat: pl.lat,
                    lng: pl.lng,
                  });
                  setMapRouteCoords([]);
                  setSection('map');
                } else {
                  setSection('map');
                }
              }}
              onLogExpense={async (title, category, amount) => {
                await addWalletTransaction(title, category, amount);
                notify(`Записано в Wallet: ${title} (-${amount.toLocaleString('ru-RU')} ₸)`);
              }}
            />
          )}


          {/* Persistent Mounted Radio Module for FloatingMiniPlayer Background Audio */}
          {musicMounted && (
            <div className={section === 'music' ? 'block' : 'hidden'}>
              <QalaMusicModule
                onMediaChange={handleRadioMediaChange}
                externalCommand={
                  mediaCommand && mediaCommand.target === 'radio'
                    ? { target: 'radio' as const, action: mediaCommand.action, seq: mediaCommand.seq }
                    : null
                }
              />
            </div>
          )}

          {section === 'sport' && (
            <QalaSportModule
              onOpenOnMap={(name, address, lat, lng) => {
                setMapDestination({ name, address, lat, lng });
                setSection('map');
              }}
              onLogWorkoutPlan={async (title) => {
                await fetch('/api/plans', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ title, dateLabel: 'Выполнено' }),
                });
                await refreshWalletAndPlans();
                notify('Тренировка записана в историю');
              }}
            />
          )}


          {section === 'wallet' && (
            <div className="space-y-5">
            <QalaPayPanel returnPaymentId={payReturn} onReturnHandled={clearPayReturn} />
            <QalaWalletModule
              transactions={walletTx}
              totalSpent={walletTotal}
              plans={plans}
              onAddTransaction={addWalletTransaction}
              onDeleteTransaction={async (id) => {
                await fetch(`/api/wallet/${encodeURIComponent(id)}`, { method: 'DELETE' });
                await refreshWalletAndPlans();
              }}
              onAddPlan={async (title, dateLabel) => {
                await fetch('/api/plans', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ title, dateLabel }),
                });
                await refreshWalletAndPlans();
              }}
              onTogglePlan={async (id, completed) => {
                await fetch(`/api/plans/${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ completed }),
                });
                await refreshWalletAndPlans();
              }}
              onDeletePlan={async (id) => {
                await fetch(`/api/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
                await refreshWalletAndPlans();
              }}
            />
            </div>
          )}

          {section === 'offline' && <QalaOfflineModule onNotify={notify} />}


          </Suspense>
          </div>
        </div>
      </div>

      {/* FLOATING MINI-PLAYER (TV & Radio background control) */}
      {!isTvFullscreen && (
        <FloatingMiniPlayer
          media={miniPlayerMedia}
          isMobileLayout={isMobilePreview}
          onTogglePlay={() => {
            if (!miniPlayerMedia) return;
            cmdSeqRef.current += 1;
            setMediaCommand({
              target: miniPlayerMedia.kind,
              action: 'toggle',
              seq: cmdSeqRef.current,
            });
            setMiniPlayerMedia((prev) => (prev ? { ...prev, isPlaying: !prev.isPlaying } : null));
          }}
          onOpenFull={() => {
            if (!miniPlayerMedia) return;
            setSection(miniPlayerMedia.kind === 'tv' ? 'tv' : 'music');
          }}
          onClose={() => {
            if (miniPlayerMedia) {
              cmdSeqRef.current += 1;
              setMediaCommand({
                target: miniPlayerMedia.kind,
                action: 'stop',
                seq: cmdSeqRef.current,
              });
            }
            setMiniPlayerMedia(null);
          }}
        />
      )}

      {/* ТЕЛЕФОН (A нұсқасы): шыны док, ортада «Q» — барлық сервистер торын ашады. Компьютерде оның орнына сол жақтағы панель */}
      {!showSidebar && !isTvFullscreen && (
        <nav
          aria-label="Мобильная навигация"
          className={`qala-dock fixed inset-x-3 bottom-2 z-[1000] mx-auto grid h-[62px] max-w-[440px] grid-cols-5 items-center rounded-[24px] border border-white/75 bg-[#fffaf2]/88 px-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_32px_rgba(40,32,20,0.18)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/10 dark:bg-slate-900/88 ${
            isMobilePreview ? 'max-w-[406px]' : ''
          }`}
        >
          {(() => {
            const L = (kk: string, ru: string, en: string) => (uiLang === 'kk' ? kk : uiLang === 'en' ? en : ru);
            const left = MEDIA_MODE
              ? []
              : [
                  { id: 'dashboard' as QalaSection, label: L('Басты', 'Главная', 'Home'), icon: Home },
                  { id: 'bus' as QalaSection, label: L('Автобус', 'Автобусы', 'Bus'), icon: Bus },
                ];
            const right = MEDIA_MODE
              ? []
              : [
                  { id: 'map' as QalaSection, label: t.mapTab, icon: Compass },
                  { id: 'wallet' as QalaSection, label: 'Qala Pay', icon: Wallet },
                ];
            const tab = (tb: { id: QalaSection; label: string; icon: typeof Home }) => {
              const Icon = tb.icon;
              const active = section === tb.id && !serviceSheetOpen;
              return (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => {
                    setServiceSheetOpen(false);
                    setSection(tb.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl transition-[color,transform] duration-150 active:scale-[0.93] ${
                    active ? 'text-teal-800 dark:text-teal-300' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className={`flex h-7 w-11 items-center justify-center rounded-full transition-all duration-200 ${active ? 'qala-dock-pill-on bg-teal-600/15 dark:bg-teal-400/15' : 'scale-90'}`}>
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.9} />
                  </span>
                  <span className={`text-[10px] tracking-tight whitespace-nowrap ${active ? 'font-extrabold' : 'font-semibold'}`}>{tb.label}</span>
                </button>
              );
            };
            return (
              <>
                {left.length ? left.map(tab) : <span />}
                {!left.length && <span />}
                <div className="flex justify-center">
                  <button
                    type="button"
                    data-more-nav
                    onClick={openMore}
                    aria-label={t.allServices}
                    aria-expanded={serviceSheetOpen}
                    className={`-mt-8 flex h-[60px] w-[60px] items-center justify-center rounded-[22px] bg-gradient-to-b from-[#14918a] to-[#0f766e] text-white shadow-[0_10px_24px_rgba(15,118,110,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] ring-[5px] ring-[#f6f1e8] transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-95 dark:ring-slate-950 ${
                      serviceSheetOpen ? 'rotate-45' : ''
                    }`}
                  >
                    {serviceSheetOpen ? <X className="h-6 w-6 -rotate-45" strokeWidth={2.2} /> : <LayoutGrid className="h-6 w-6" strokeWidth={2} />}
                  </button>
                </div>
                {right.length ? right.map(tab) : <span />}
                {!right.length && <span />}
              </>
            );
          })()}
        </nav>
      )}

      {/* «Тағы»: компьютерде — доктан шығатын панель (бетті ауыстырмайды), телефонда — B нұсқасы */}
      <MorePanel
        open={serviceSheetOpen && showSidebar}
        activeSection={section}
        sysTab={systemTab}
        onSelect={goMore}
        onClose={() => setServiceSheetOpen(false)}
        isAdmin={isAdmin}
        lang={uiLang}
      />
      <MoreSheet
        open={serviceSheetOpen && !showSidebar}
        activeSection={section}
        sysTab={systemTab}
        onSelect={goMore}
        onClose={() => setServiceSheetOpen(false)}
        isAdmin={isAdmin}
        lang={uiLang}
      />

      {/* GLOBAL COMMAND PALETTE (Ctrl+K / Cmd+K) */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 sm:pt-24 backdrop-blur-sm"
          onClick={() => setCommandOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass w-full max-w-xl overflow-hidden rounded-3xl shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-900/10 px-4 py-3 dark:border-white/10">
              <Command className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <input
                type="search"
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="Быстрый переход: остановка, маршрут, ЖКХ, ТВ канал, место…"
                className="flex-1 bg-transparent text-sm font-medium text-slate-900 placeholder-slate-500 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded-lg bg-white/70 p-1.5 text-slate-700 hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                aria-label="Закрыть палитру команд"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {commandResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Ничего не найдено по запросу «{commandQuery}»
                </div>
              ) : (
                commandResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.run();
                      setCommandOpen(false);
                      setCommandQuery('');
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors hover:bg-white/80 dark:hover:bg-slate-800/80"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-900/10 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      {item.badge}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* DRIVING FOCUS MODE HUD OVERLAY («За рулём») */}
      {drivingMode && (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950/95 p-4 sm:p-8 text-white backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
                <Gauge className="h-6 w-6" />
              </div>
              <div>
                <div className="font-display text-xl font-extrabold">Режим «За рулём» · QALA HUD</div>
                <div className="text-xs text-slate-300">
                  {currentLocation.address} · {tempLabel(weather.temperature)}°C · {frostAdvisoryLabel}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrivingMode(false)}
              className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-white/15 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
              Выйти
            </button>
          </div>

          <div className="my-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-6">
            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                setSection('map');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-sky-600 p-6 text-left shadow-xl hover:bg-sky-500"
            >
              <Navigation className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">Карта и GPS</div>
                <div className="text-sm text-sky-100">Маршрут, парковки и «Я припарковался»</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                launchQuickRoute('home');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-amber-500 p-6 text-left text-slate-950 shadow-xl hover:bg-amber-400"
            >
              <Home className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">Домой</div>
                <div className="text-sm font-semibold text-slate-900">
                  {profile.address || 'Нұржол желек жолы, 14'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                setSection('traffic');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-rose-600 p-6 text-left shadow-xl hover:bg-rose-500"
            >
              <CloudSun className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">Пробки и мосты</div>
                <div className="text-sm text-rose-100">Сергек, AQI и загруженность переправ</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                setSection('ai');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-indigo-600 p-6 text-left shadow-xl hover:bg-indigo-500"
            >
              <Sparkles className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">Голосовой AI</div>
                <div className="text-sm text-indigo-100">«Маршрут до…», «Включи ТВ», расходы</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                setSection('music');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-violet-600 p-6 text-left shadow-xl hover:bg-violet-500"
            >
              <Radio className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">Qala Радио</div>
                <div className="text-sm text-violet-100">Казахстанские FM-станции в пути</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDrivingMode(false);
                setSection('info');
              }}
              className="flex min-h-[112px] items-center gap-4 rounded-3xl bg-emerald-700 p-6 text-left shadow-xl hover:bg-emerald-600"
            >
              <Phone className="h-10 w-10 shrink-0" />
              <div>
                <div className="font-display text-2xl font-extrabold">iKomek 109 / ПДД</div>
                <div className="text-sm text-emerald-100">Штрафы МРП, 109 и экстренные службы</div>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-slate-400">
            <span>Экстренные номера Астаны: 109 (iKomek) · 102 (Полиция) · 103 (Скорая) · 112 (ЧС)</span>
            <span className="font-mono text-slate-300">
              {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
            </span>
          </div>
        </div>
      )}

      {/* Offline Status Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 left-4 md:bottom-24 md:left-6 z-[1050] rounded-2xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-xl"
        >
          Офлайн-режим — используются кэшированные данные
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 md:bottom-24 md:right-6 z-[1050] rounded-2xl bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md dark:bg-slate-100 dark:text-slate-950"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
