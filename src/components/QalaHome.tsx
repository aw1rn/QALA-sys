/**
 * «Қала бүгін» — QALA басты экраны: ауа райы, жақын аялдамалар, бағам,
 * кептеліс, жылдам сервистер, жаңалықтар және афиша.
 */
import {
  Bus,
  CalendarDays,
  ChevronRight,
  CloudSun,
  Coins,
  Compass,
  ExternalLink,
  Film,
  Footprints,
  Newspaper,
  Radio,
  Sparkles,
  Tv,
  Wallet,
  Activity,
  Car,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CurrentGeoState, QalaSection } from '../types/qala';
import { QINO_URL, SPORT_URL, openExternal } from '../data/externalApps';
import type { AvtobysStop } from './QalaAvtobys';
import { MyCityCard } from './QalaMyCity';
import type { MyPlace, MyStop } from '../data/myPlaces';

type Lang = 'kk' | 'ru' | 'en';

interface Weather {
  temperature: number;
  apparentTemperature: number;
  windSpeed?: number;
  description: string;
}
interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}
interface EventItem {
  id: number | string;
  title: string;
  type?: string;
  venue?: string;
  date?: string;
  priceFrom?: number;
  url?: string;
}

const TR = {
  title: { kk: 'Қала бүгін', ru: 'Город сегодня', en: 'City today' },
  feels: { kk: 'сезіледі', ru: 'ощущается', en: 'feels like' },
  wind: { kk: 'жел', ru: 'ветер', en: 'wind' },
  ms: { kk: 'м/с', ru: 'м/с', en: 'm/s' },
  stops: { kk: 'Жақын аялдамалар', ru: 'Остановки рядом', en: 'Stops nearby' },
  allStops: { kk: 'Qala Avtobys', ru: 'Qala Avtobys', en: 'Qala Avtobys' },
  noStops: { kk: 'Жақын маңда аялдама жоқ', ru: 'Рядом остановок нет', en: 'No stops nearby' },
  rates: { kk: 'Валюта бағамы', ru: 'Курс валют', en: 'Exchange rates' },
  traffic: { kk: 'Кептеліс', ru: 'Пробки', en: 'Traffic' },
  trafficNote: { kk: 'қарбалас сағат бойынша бағалау', ru: 'оценка по часу пик', en: 'rush-hour estimate' },
  services: { kk: 'Сервистер', ru: 'Сервисы', en: 'Services' },
  news: { kk: 'Жаңалықтар', ru: 'Новости', en: 'News' },
  events: { kk: 'Астана афишасы', ru: 'Афиша Астаны', en: 'Astana events' },
  from: { kk: 'бастап', ru: 'от', en: 'from' },
  min: { kk: 'мин', ru: 'мин', en: 'min' },
  m: { kk: 'м', ru: 'м', en: 'm' },
  loading: { kk: 'жүктелуде…', ru: 'загрузка…', en: 'loading…' },
} satisfies Record<string, Record<Lang, string>>;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { credentials: 'same-origin' });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

const card = 'liquid-glass rounded-3xl p-4';
const h3 = 'flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-slate-100';

// Дала палитрасы — «Барлық сервистер» парағы мен сол жақ панельдегі топ түстерімен бірдей
const DALA_TINT = {
  city: { fg: '#0f766e', bg: 'rgba(20,145,138,0.14)' },
  money: { fg: '#a16207', bg: 'rgba(234,179,8,0.18)' },
  leisure: { fg: '#c2410c', bg: 'rgba(249,115,22,0.15)' },
  helper: { fg: '#115e59', bg: 'rgba(45,212,191,0.18)' },
} as const;

export function QalaHome({
  lang,
  currentLocation,
  hideFun = false,
  hideServices = false,
  onOpen,
  onPlanTo,
  onShowStop,
  onPickOnMap,
}: {
  lang: Lang;
  currentLocation: CurrentGeoState;
  hideFun?: boolean;
  /** компьютерде сол жақ панель барлық сервисті көрсетеді — тор қайталанбасын */
  hideServices?: boolean;
  onOpen: (s: QalaSection) => void;
  /** «Менің қалам»: үйге / жұмысқа маршрут */
  onPlanTo: (p: MyPlace) => void;
  onShowStop: (s: MyStop) => void;
  onPickOnMap: () => void;
}) {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [stops, setStops] = useState<AvtobysStop[] | null>(null);
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [traffic, setTraffic] = useState<number | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);

  useEffect(() => {
    void getJson<Weather>('/api/weather').then((w) => w && typeof w.temperature === 'number' && setWeather(w));
    void getJson<{ rates: Record<string, number> }>('/api/rates').then((r) => r && setRates(r.rates));
    void getJson<{ cityScore: number }>('/api/traffic').then((t) => t && setTraffic(t.cityScore));
    void getJson<{ events: EventItem[] }>('/api/events/astana').then((e) => e && setEvents(e.events.slice(0, 4)));
  }, []);

  useEffect(() => {
    void getJson<{ items: NewsItem[] }>(`/api/news?lang=${lang}`).then((n) => n && setNews(n.items.slice(0, 5)));
  }, [lang]);

  useEffect(() => {
    void getJson<{ stops: AvtobysStop[] }>(`/api/avtobys/near?lat=${currentLocation.lat}&lng=${currentLocation.lng}&limit=3`).then((r) =>
      setStops(r ? r.stops : []),
    );
  }, [currentLocation.lat, currentLocation.lng]);

  const locale = lang === 'kk' ? 'kk-KZ' : lang === 'en' ? 'en-GB' : 'ru-RU';
  // Браузерлердің kk-KZ форматтауы тұрақсыз («M12») — қазақша қолмен құрамыз
  const KK_DAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
  const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
  const now = new Date();
  const today =
    lang === 'kk'
      ? `${now.getDate()} ${KK_MONTHS[now.getMonth()]}, ${KK_DAYS[now.getDay()]}`
      : now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const shortMonth = (iso: string) => {
    const d = new Date(iso);
    return lang === 'kk' ? KK_MONTHS[d.getMonth()].slice(0, 3) + '.' : d.toLocaleDateString(locale, { month: 'short' });
  };
  const temp = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}°`;

  const allTiles: Array<{ key: string; label: string; icon: typeof Bus; tint: keyof typeof DALA_TINT; run: () => void; external?: boolean; fun?: boolean }> = [
    { key: 'bus', label: 'Qala Avtobys', icon: Bus, tint: 'city', run: () => onOpen('bus') },
    { key: 'map', label: lang === 'kk' ? 'Карта' : lang === 'en' ? 'Map' : 'Карта', icon: Compass, tint: 'city', run: () => onOpen('map') },
    { key: 'pay', label: 'Qala Pay', icon: Wallet, tint: 'money', run: () => onOpen('wallet') },
    { key: 'traffic', label: lang === 'kk' ? 'Кептеліс · ауа райы' : lang === 'en' ? 'Traffic · weather' : 'Пробки · погода', icon: CloudSun, tint: 'city', run: () => onOpen('traffic') },
    { key: 'radio', label: lang === 'kk' ? 'Музыка · радио' : lang === 'en' ? 'Music · radio' : 'Музыка · радио', icon: Radio, tint: 'leisure', run: () => onOpen('music'), fun: true },
    { key: 'tv', label: 'Qala TV', icon: Tv, tint: 'leisure', run: () => onOpen('tv'), fun: true },
    { key: 'ai', label: 'Qala AI', icon: Sparkles, tint: 'helper', run: () => onOpen('ai') },
    { key: 'fx', label: lang === 'kk' ? 'Валюта · eGov' : lang === 'en' ? 'Currency · eGov' : 'Валюты · eGov', icon: Coins, tint: 'money', run: () => onOpen('info') },
    { key: 'qino', label: 'Qala Qino', icon: Film, tint: 'leisure', run: () => openExternal(QINO_URL), external: true, fun: true },
    { key: 'sport', label: 'QalaSport', icon: Activity, tint: 'leisure', run: () => openExternal(SPORT_URL), external: true },
  ];
  const tiles = allTiles.filter((t) => !hideFun || !t.fun);

  const trafficLevel = traffic == null ? '' : traffic >= 7 ? 'bg-rose-500' : traffic >= 4 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="space-y-4" translate="no">
      {/* тақырып + ауа райы */}
      <div className="liquid-glass relative overflow-hidden rounded-3xl p-5">
        <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-sky-400/20 blur-3xl" />
        <p className="text-xs font-bold tracking-wide text-slate-500 uppercase first-letter:uppercase dark:text-slate-400">{today} · Астана</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">{TR.title[lang]}</h1>
          <button type="button" onClick={() => onOpen('traffic')} className="flex items-center gap-3 text-left">
            <CloudSun className="h-9 w-9 text-sky-600" />
            <span>
              <span className="block font-display text-3xl leading-none font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
                {weather ? temp(weather.temperature) : '—'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {weather ? (
                  <>
                    {/* сипаттама бөлек түйін — сөздік оны жеке аударады («Пасмурно» → «Бұлтты») */}
                    <span>{weather.description}</span>
                    {`, ${TR.feels[lang]} ${temp(weather.apparentTemperature)}${weather.windSpeed != null ? ` · ${TR.wind[lang]} ${weather.windSpeed} ${TR.ms[lang]}` : ''}`}
                  </>
                ) : (
                  TR.loading[lang]
                )}
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* менің қалам: үй, жұмыс, таңдаулы аялдамалар */}
      <MyCityCard lang={lang} currentLocation={currentLocation} onPlanTo={onPlanTo} onShowStop={onShowStop} onPickOnMap={onPickOnMap} />

      <div className="grid gap-4 md:grid-cols-3">
        {/* жақын аялдамалар */}
        <div className={`${card} md:col-span-2`}>
          <div className="mb-2 flex items-center justify-between">
            <h3 className={h3}>
              <Bus className="h-4 w-4 text-teal-700" /> {TR.stops[lang]}
            </h3>
            <button type="button" onClick={() => onOpen('bus')} className="flex items-center gap-1 text-xs font-bold text-teal-800 dark:text-teal-300">
              {TR.allStops[lang]} <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1.5">
            {stops == null && <p className="text-sm text-slate-500">{TR.loading[lang]}</p>}
            {stops && !stops.length && <p className="text-sm text-slate-500">{TR.noStops[lang]}</p>}
            {stops?.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpen('bus')}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/60 px-3 py-2 text-left hover:bg-white/80 dark:bg-white/5 dark:hover:bg-white/10"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                  <Bus className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'kk' && s.nameKk ? s.nameKk : s.name}
                </span>
                <span className="flex items-center gap-1 text-xs font-bold text-slate-600 tabular-nums dark:text-slate-300">
                  <Footprints className="h-3.5 w-3.5" /> {s.walkMin} {TR.min[lang]} · {s.distanceM} {TR.m[lang]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* бағам + кептеліс */}
        <div className="grid gap-4">
          <button type="button" onClick={() => onOpen('info')} className={`${card} text-left`}>
            <h3 className={h3}>
              <Coins className="h-4 w-4 text-[#a16207]" /> {TR.rates[lang]}
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(['USD', 'EUR', 'RUB'] as const).map((c) => (
                <span key={c} className="rounded-xl bg-white/60 px-2 py-1.5 text-center dark:bg-white/5">
                  <span className="block text-[10px] font-bold text-slate-500">{c}</span>
                  <span className="block text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                    {rates?.[c] != null ? rates[c].toLocaleString('ru-RU', { maximumFractionDigits: 2 }) : '—'}
                  </span>
                </span>
              ))}
            </div>
          </button>
          <button type="button" onClick={() => onOpen('traffic')} className={`${card} text-left`}>
            <h3 className={h3}>
              <Car className="h-4 w-4 text-[#0f766e]" /> {TR.traffic[lang]}
            </h3>
            <div className="mt-2 flex items-center gap-2">
              <span className={`h-3 w-3 rounded-full ${trafficLevel || 'bg-slate-300'}`} />
              <span className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                {traffic != null ? `${traffic}/10` : '—'}
              </span>
              <span className="text-[11px] text-slate-500">{TR.trafficNote[lang]}</span>
            </div>
          </button>
        </div>
      </div>

      {/* сервистер */}
      {!hideServices && (
      <div className={card}>
        <h3 className={`${h3} mb-3`}>{TR.services[lang]}</h3>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-10">
          {tiles.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={t.run}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition hover:bg-white/60 dark:hover:bg-white/10"
              >
                <span
                  className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_8px_rgba(60,52,40,0.08)] transition-transform group-active:scale-95 dark:border-white/10"
                  style={{ background: DALA_TINT[t.tint].bg, color: DALA_TINT[t.tint].fg }}
                >
                  <Icon className="h-6 w-6" strokeWidth={1.8} />
                  {t.external && (
                    <ExternalLink className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-white p-0.5 text-slate-700 shadow" />
                  )}
                </span>
                <span className="text-[11px] leading-tight font-bold text-slate-800 dark:text-slate-200">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* жаңалықтар */}
        <div className={card}>
          <h3 className={`${h3} mb-2`}>
            <Newspaper className="h-4 w-4 text-sky-700" /> {TR.news[lang]}
          </h3>
          <div className="space-y-1">
            {!news.length && <p className="text-sm text-slate-500">{TR.loading[lang]}</p>}
            {news.map((n) => {
              const inner = (
                <>
                  <span className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</span>
                  <span className="text-[11px] text-slate-500">
                    {n.source}
                    {n.publishedAt ? ` · ${new Date(n.publishedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}` : ''}
                  </span>
                </>
              );
              return n.url ? (
                <a key={n.id} href={n.url} target="_blank" rel="noopener noreferrer" className="block rounded-2xl px-2 py-1.5 hover:bg-white/60 dark:hover:bg-white/10">
                  {inner}
                </a>
              ) : (
                <div key={n.id} className="px-2 py-1.5">
                  {inner}
                </div>
              );
            })}
          </div>
        </div>

        {/* афиша */}
        <div className={card}>
          <h3 className={`${h3} mb-2`}>
            <CalendarDays className="h-4 w-4 text-[#c2410c]" /> {TR.events[lang]}
          </h3>
          <div className="space-y-1">
            {!events.length && <p className="text-sm text-slate-500">{TR.loading[lang]}</p>}
            {events.map((e) => (
              <a
                key={e.id}
                href={e.url || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-white/60 dark:hover:bg-white/10"
              >
                <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-white/70 text-[10px] leading-none font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  {e.date ? (
                    <>
                      <span className="text-base">{new Date(e.date).getDate()}</span>
                      <span>{shortMonth(e.date)}</span>
                    </>
                  ) : (
                    <CalendarDays className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{e.title}</span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {[e.type, e.venue, e.priceFrom ? `${TR.from[lang]} ${e.priceFrom.toLocaleString('ru-RU')} ₸` : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
